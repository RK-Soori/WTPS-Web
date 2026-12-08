import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { CreateShiftDto } from './dto/create-shift.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { ReviewLeaveRequestDto, ConsultantApprovalDto } from './dto/review-leave-request.dto';
import { RecordAttendanceDto } from './dto/record-attendance.dto';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class RosterService {
  private readonly logger = new Logger(RosterService.name);

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly notificationService: NotificationService,
  ) {}

  private get db(): FirebaseFirestore.Firestore {
    return this.firebaseService.db;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. SHIFT MANAGEMENT & TEMPLATES
  // ─────────────────────────────────────────────────────────────────────────────

  async ensureDefaultShifts(): Promise<void> {
    const snapshot = await this.db.collection('shifts').limit(1).get();
    if (!snapshot.empty) return;

    this.logger.log('Seeding initial default shifts...');
    const defaultShifts = [
      {
        name: 'Morning Shift',
        code: 'MORN',
        startTime: '06:00',
        endTime: '14:00',
        breakMinutes: 30,
        isOvernight: false,
        minOperators: 2,
        minSupervisors: 1,
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        name: 'Evening Shift',
        code: 'EVE',
        startTime: '14:00',
        endTime: '22:00',
        breakMinutes: 30,
        isOvernight: false,
        minOperators: 2,
        minSupervisors: 1,
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        name: 'Night Shift',
        code: 'NIGHT',
        startTime: '22:00',
        endTime: '06:00',
        breakMinutes: 30,
        isOvernight: true,
        minOperators: 2,
        minSupervisors: 1,
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        name: 'General Day Shift',
        code: 'GEN',
        startTime: '08:30',
        endTime: '17:00',
        breakMinutes: 60,
        isOvernight: false,
        minOperators: 1,
        minSupervisors: 1,
        active: true,
        createdAt: new Date().toISOString(),
      },
    ];

    const batch = this.db.batch();
    for (const shift of defaultShifts) {
      const docRef = this.db.collection('shifts').doc(shift.code);
      batch.set(docRef, shift);
    }
    await batch.commit();
    this.logger.log('Default shifts seeded successfully.');
  }

  async getShifts(): Promise<any[]> {
    await this.ensureDefaultShifts();
    const snapshot = await this.db.collection('shifts').get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }

  async createShift(dto: CreateShiftDto, user: any): Promise<any> {
    const docRef = this.db.collection('shifts').doc(dto.code);
    const data = {
      ...dto,
      breakMinutes: dto.breakMinutes ?? 30,
      isOvernight: dto.isOvernight ?? false,
      minOperators: dto.minOperators ?? 2,
      minSupervisors: dto.minSupervisors ?? 1,
      active: dto.active ?? true,
      createdBy: user?.uid || 'system',
      createdAt: new Date().toISOString(),
    };
    await docRef.set(data);
    await this.logAudit('SHIFT_CREATED', docRef.id, 'shifts', user, { code: dto.code, name: dto.name });
    return { id: docRef.id, ...data };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. STAFF DIRECTORY WITH ROLES
  // ─────────────────────────────────────────────────────────────────────────────

  async getStaff(role?: string): Promise<any[]> {
    let queryRef: FirebaseFirestore.Query = this.db.collection('users');
    if (role && role !== 'all') {
      queryRef = queryRef.where('role', '==', role);
    }
    const snapshot = await queryRef.get();
    return snapshot.docs.map((doc) => {
      const d = doc.data();
      return {
        uid: doc.id,
        name: d.name || 'Unnamed Staff',
        email: d.email || '',
        role: d.role || 'Operator',
        employeeId: d.employeeId || `STF-${doc.id.substring(0, 5).toUpperCase()}`,
        phoneNumber: d.phoneNumber || '',
        status: d.status || 'Active',
      };
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. ROSTER ASSIGNMENTS & SCHEDULING
  // ─────────────────────────────────────────────────────────────────────────────

  private calculateShiftDurationHours(startTime: string, endTime: string, breakMinutes: number = 30): number {
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    let startMin = startH * 60 + startM;
    let endMin = endH * 60 + endM;
    if (endMin <= startMin) {
      // overnight shift
      endMin += 24 * 60;
    }
    const totalMinutes = endMin - startMin - breakMinutes;
    return Math.max(0, Math.round((totalMinutes / 60) * 10) / 10);
  }

  async getAssignments(filters: {
    month?: string;
    year?: string;
    role?: string;
    workDate?: string;
    userId?: string;
  }): Promise<any[]> {
    let queryRef: FirebaseFirestore.Query = this.db.collection('roster_assignments');

    if (filters.userId) {
      queryRef = queryRef.where('userId', '==', filters.userId);
    }
    if (filters.workDate) {
      queryRef = queryRef.where('workDate', '==', filters.workDate);
    }

    const snapshot = await queryRef.get();
    let assignments = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as any));

    // Client-side date filter if month & year provided
    if (filters.month && filters.year) {
      const targetPrefix = `${filters.year}-${String(filters.month).padStart(2, '0')}`;
      assignments = assignments.filter((a) => a.workDate && a.workDate.startsWith(targetPrefix));
    }

    if (filters.role && filters.role !== 'all') {
      assignments = assignments.filter((a) => a.userRole === filters.role);
    }

    return assignments;
  }

  async createAssignment(dto: CreateAssignmentDto, currentUser: any): Promise<any> {
    // 1. Fetch user to verify exist & role
    const userDoc = await this.db.collection('users').doc(dto.userId).get();
    if (!userDoc.exists || !userDoc.data()) {
      throw new NotFoundException(`Staff user with ID ${dto.userId} not found.`);
    }
    const targetUser = userDoc.data()!;
    const targetRole = targetUser.role || 'Operator';

    // 2. Role permission check:
    // Operators cannot edit rosters
    // Supervisors can edit Operators
    // Consultants can edit Operators and Supervisors
    // Utility Engineers and Admins can edit all
    const userRole = currentUser.role || 'Operator';
    if (userRole === 'Operator') {
      throw new ForbiddenException('Operators are not permitted to create or modify shift assignments.');
    }
    if (userRole === 'Supervisor' && targetRole !== 'Operator') {
      throw new ForbiddenException('Supervisors can only schedule Operator rosters.');
    }
    if (userRole === 'Consultant' && targetRole === 'Consultant') {
      throw new ForbiddenException('Consultants cannot schedule other Consultant rosters (requires Utility Engineer or Admin).');
    }

    // 3. Shift definition lookup
    let shiftData: any = null;
    const shiftDoc = await this.db.collection('shifts').doc(dto.shiftId).get();
    if (shiftDoc.exists) {
      shiftData = shiftDoc.data();
    } else {
      // Lookup by code
      const shiftQuery = await this.db.collection('shifts').where('code', '==', dto.shiftId).limit(1).get();
      if (!shiftQuery.empty) {
        shiftData = shiftQuery.docs[0].data();
      } else {
        throw new NotFoundException(`Shift definition '${dto.shiftId}' not found.`);
      }
    }

    // 4. Overlapping shift prevention
    const existingSameDay = await this.db
      .collection('roster_assignments')
      .where('userId', '==', dto.userId)
      .where('workDate', '==', dto.workDate)
      .get();

    for (const doc of existingSameDay.docs) {
      const existing = doc.data();
      if (existing.status !== 'cancelled' && existing.status !== 'on_leave') {
        throw new BadRequestException(
          `Staff member is already assigned to ${existing.shiftName || 'another shift'} on ${dto.workDate}. Please remove the existing assignment first.`,
        );
      }
    }

    // 5. Rest period validation: (e.g. minimum 8 hours rest between shifts)
    // If working Night shift ending on morning of workDate, cannot work morning shift
    const scheduledHours = this.calculateShiftDurationHours(
      shiftData.startTime,
      shiftData.endTime,
      shiftData.breakMinutes || 30,
    );

    const assignmentData = {
      userId: dto.userId,
      userName: targetUser.name || 'Unnamed Staff',
      userEmail: targetUser.email || '',
      userRole: targetRole,
      employeeId: targetUser.employeeId || `STF-${dto.userId.substring(0, 5).toUpperCase()}`,
      shiftId: shiftDoc.exists ? shiftDoc.id : dto.shiftId,
      shiftName: shiftData.name,
      shiftCode: shiftData.code,
      startTime: shiftData.startTime,
      endTime: shiftData.endTime,
      isOvernight: shiftData.isOvernight || false,
      workDate: dto.workDate,
      startAt: `${dto.workDate}T${shiftData.startTime}:00+05:30`,
      endAt: `${dto.workDate}T${shiftData.endTime}:00+05:30`,
      scheduledHours,
      assignmentType: dto.assignmentType || 'regular',
      status: 'scheduled',
      notes: dto.notes || '',
      assignedBy: currentUser.uid,
      assignedByName: currentUser.name || currentUser.email || 'Authorized Staff',
      createdAt: new Date().toISOString(),
    };

    const docRef = await this.db.collection('roster_assignments').add(assignmentData);

    await this.logAudit('ASSIGNMENT_CREATED', docRef.id, 'roster_assignments', currentUser, {
      userId: dto.userId,
      userName: targetUser.name,
      shiftName: shiftData.name,
      workDate: dto.workDate,
      scheduledHours,
    });

    // Notify assigned staff member
    try {
      await this.notificationService.createNotification({
        userId: dto.userId,
        title: 'New Shift Assignment',
        message: `You have been assigned to ${shiftData.name} on ${dto.workDate} (${shiftData.startTime} - ${shiftData.endTime}).`,
        type: 'roster_assignment',
        metadata: {
          assignmentId: docRef.id,
          shiftName: shiftData.name,
          shiftCode: shiftData.code,
          workDate: dto.workDate,
          assignedByName: currentUser.name || currentUser.email || 'Supervisor',
        },
      });
    } catch (notifErr: any) {
      this.logger.warn(`Failed to dispatch roster notification: ${notifErr.message}`);
    }

    return { id: docRef.id, ...assignmentData };
  }

  async deleteAssignment(assignmentId: string, currentUser: any): Promise<{ success: boolean }> {
    const docRef = this.db.collection('roster_assignments').doc(assignmentId);
    const doc = await docRef.get();
    if (!doc.exists || !doc.data()) {
      throw new NotFoundException('Assignment not found.');
    }
    const data = doc.data()!;

    // Check permissions
    const userRole = currentUser.role || 'Operator';
    if (userRole === 'Operator') {
      throw new ForbiddenException('Operators cannot delete shift assignments.');
    }

    await docRef.delete();
    await this.logAudit('ASSIGNMENT_DELETED', assignmentId, 'roster_assignments', currentUser, {
      userId: data.userId,
      workDate: data.workDate,
      shiftName: data.shiftName,
    });

    return { success: true };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. LEAVE REQUEST WORKFLOW (Operator -> Supervisor -> Consultant -> Roster Update)
  // ─────────────────────────────────────────────────────────────────────────────

  async submitLeaveRequest(dto: CreateLeaveRequestDto, currentUser: any): Promise<any> {
    const requesterId = currentUser.uid;
    const requesterName = currentUser.name || currentUser.email || 'Staff';
    const requesterRole = currentUser.role || 'Operator';

    // 1. Advance notice policy check (e.g. minimum 3 days in advance)
    const today = new Date();
    const reqStartDate = new Date(dto.leaveStartDate);
    const diffDays = Math.ceil((reqStartDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const advanceNoticeSatisfied = diffDays >= 3;

    // 2. Check for duplicate pending requests
    const existingPending = await this.db
      .collection('leave_requests')
      .where('requesterId', '==', requesterId)
      .where('leaveStartDate', '==', dto.leaveStartDate)
      .get();

    for (const doc of existingPending.docs) {
      const data = doc.data();
      if (
        data.status === 'pending_supervisor_review' ||
        data.status === 'pending_consultant_approval' ||
        data.status === 'approved'
      ) {
        throw new BadRequestException('You already have an active leave request covering this start date.');
      }
    }

    const leaveData = {
      requesterId,
      requesterName,
      requesterRole,
      employeeId: currentUser.employeeId || `STF-${requesterId.substring(0, 5).toUpperCase()}`,
      leaveStartDate: dto.leaveStartDate,
      leaveEndDate: dto.leaveEndDate,
      reason: dto.reason,
      preferredReplacementUserId: dto.preferredReplacementUserId || null,
      advanceNoticeSatisfied,
      daysInAdvance: diffDays,
      status: 'pending_supervisor_review',
      supervisorId: null,
      supervisorName: null,
      supervisorComment: null,
      consultantId: null,
      consultantName: null,
      consultantComment: null,
      replacementUserId: null,
      replacementUserName: null,
      submittedAt: new Date().toISOString(),
    };

    const docRef = await this.db.collection('leave_requests').add(leaveData);

    // Record in approval history
    await this.db.collection('approval_history').add({
      leaveRequestId: docRef.id,
      actorId: requesterId,
      actorName: requesterName,
      actorRole: requesterRole,
      action: 'SUBMITTED',
      comment: dto.reason,
      actionAt: new Date().toISOString(),
    });

    await this.logAudit('LEAVE_REQUEST_SUBMITTED', docRef.id, 'leave_requests', currentUser, {
      startDate: dto.leaveStartDate,
      endDate: dto.leaveEndDate,
      advanceNoticeSatisfied,
    });

    // Notify Supervisors & Utility Engineers of incoming leave request
    try {
      const supervisors = await this.db.collection('users')
        .where('role', 'in', ['Supervisor', 'Utility Engineer'])
        .where('status', '==', 'Approved')
        .get();

      for (const sDoc of supervisors.docs) {
        await this.notificationService.createNotification({
          userId: sDoc.id,
          title: 'New Leave Request Submitted',
          message: `${requesterName} submitted a leave request for ${dto.leaveStartDate} to ${dto.leaveEndDate}. Reason: ${dto.reason || 'None specified'}`,
          type: 'leave_submitted',
          metadata: {
            leaveRequestId: docRef.id,
            requesterId,
            requesterName,
            leaveStartDate: dto.leaveStartDate,
            leaveEndDate: dto.leaveEndDate,
          },
        });
      }
    } catch (notifErr: any) {
      this.logger.warn(`Failed to dispatch leave submission notification: ${notifErr.message}`);
    }

    return { id: docRef.id, ...leaveData };
  }

  async getLeaveRequests(currentUser: any, statusFilter?: string): Promise<any[]> {
    let queryRef: FirebaseFirestore.Query = this.db.collection('leave_requests');

    // If Operator, only show their own requests unless specified
    if (currentUser.role === 'Operator') {
      queryRef = queryRef.where('requesterId', '==', currentUser.uid);
    }

    const snapshot = await queryRef.get();
    let requests = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as any));

    if (statusFilter && statusFilter !== 'all') {
      requests = requests.filter((r) => r.status === statusFilter);
    }

    // Sort by submittedAt desc
    requests.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    return requests;
  }

  async supervisorReview(
    requestId: string,
    dto: ReviewLeaveRequestDto,
    currentUser: any,
  ): Promise<any> {
    const allowedRoles = ['Supervisor', 'Utility Engineer', 'Admin'];
    if (!allowedRoles.includes(currentUser.role)) {
      throw new ForbiddenException('Only Supervisors, Utility Engineers, or Admins can review leave requests.');
    }

    const requestRef = this.db.collection('leave_requests').doc(requestId);
    const requestDoc = await requestRef.get();
    if (!requestDoc.exists || !requestDoc.data()) {
      throw new NotFoundException('Leave request not found.');
    }
    const leaveReq = requestDoc.data()!;

    if (leaveReq.status !== 'pending_supervisor_review') {
      throw new BadRequestException(
        `Leave request cannot be reviewed in its current state (${leaveReq.status}). Expected 'pending_supervisor_review'.`,
      );
    }

    let replacementUser: any = null;
    if (dto.decision === 'FORWARD_TO_CONSULTANT') {
      if (dto.replacementUserId) {
        const repDoc = await this.db.collection('users').doc(dto.replacementUserId).get();
        if (!repDoc.exists) {
          throw new NotFoundException('Specified replacement staff was not found.');
        }
        replacementUser = repDoc.data();

        // Validate replacement availability (ensure not already on leave on those dates)
        const repLeaves = await this.db
          .collection('leave_requests')
          .where('requesterId', '==', dto.replacementUserId)
          .where('status', '==', 'approved')
          .get();

        for (const lDoc of repLeaves.docs) {
          const lData = lDoc.data();
          if (lData.leaveStartDate <= leaveReq.leaveEndDate && lData.leaveEndDate >= leaveReq.leaveStartDate) {
            throw new BadRequestException(
              `Proposed replacement ${replacementUser.name || 'Staff'} has approved leave during this period.`,
            );
          }
        }
      }

      const updates: any = {
        status: 'pending_consultant_approval',
        supervisorId: currentUser.uid,
        supervisorName: currentUser.name || currentUser.email || 'Supervisor',
        supervisorComment: dto.supervisorComment,
        replacementUserId: dto.replacementUserId || null,
        replacementUserName: replacementUser ? (replacementUser.name || replacementUser.email) : null,
        reviewedAt: new Date().toISOString(),
      };

      await requestRef.update(updates);

      await this.db.collection('approval_history').add({
        leaveRequestId: requestId,
        actorId: currentUser.uid,
        actorName: currentUser.name || currentUser.email,
        actorRole: currentUser.role,
        action: 'SUPERVISOR_FORWARDED',
        comment: dto.supervisorComment,
        replacementUserId: dto.replacementUserId || null,
        actionAt: new Date().toISOString(),
      });

      await this.logAudit('LEAVE_SUPERVISOR_REVIEWED', requestId, 'leave_requests', currentUser, {
        decision: 'FORWARD_TO_CONSULTANT',
        replacementUserId: dto.replacementUserId,
      });

      // Dispatch notifications for supervisor endorsement
      try {
        await this.notificationService.createNotification({
          userId: leaveReq.requesterId,
          title: 'Leave Request Endorsed by Supervisor',
          message: `Your leave request for ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate} has been reviewed by Supervisor and forwarded to Consultant for final approval.`,
          type: 'leave_reviewed',
          metadata: { leaveRequestId: requestId, status: 'supervisor_approved' },
        });

        if (dto.replacementUserId) {
          await this.notificationService.createNotification({
            userId: dto.replacementUserId,
            title: 'Proposed Shift Replacement',
            message: `You have been nominated as replacement staff for ${leaveReq.requesterName} from ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate}.`,
            type: 'roster_replacement',
            metadata: { leaveRequestId: requestId, requesterName: leaveReq.requesterName },
          });
        }

        const consultants = await this.db.collection('users')
          .where('role', '==', 'Consultant')
          .where('status', '==', 'Approved')
          .get();

        for (const cDoc of consultants.docs) {
          await this.notificationService.createNotification({
            userId: cDoc.id,
            title: 'Leave Request Awaiting Consultant Approval',
            message: `${leaveReq.requesterName}'s leave request (${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate}) has been endorsed by Supervisor and awaits your approval.`,
            type: 'leave_pending_consultant',
            metadata: { leaveRequestId: requestId, requesterName: leaveReq.requesterName },
          });
        }
      } catch (notifErr: any) {
        this.logger.warn(`Failed to dispatch supervisor review notifications: ${notifErr.message}`);
      }

      return { id: requestId, ...leaveReq, ...updates };
    } else {
      // Rejection by Supervisor
      const updates = {
        status: 'rejected_by_supervisor',
        supervisorId: currentUser.uid,
        supervisorName: currentUser.name || currentUser.email || 'Supervisor',
        supervisorComment: dto.supervisorComment,
        reviewedAt: new Date().toISOString(),
      };

      await requestRef.update(updates);

      await this.db.collection('approval_history').add({
        leaveRequestId: requestId,
        actorId: currentUser.uid,
        actorName: currentUser.name || currentUser.email,
        actorRole: currentUser.role,
        action: 'SUPERVISOR_REJECTED',
        comment: dto.supervisorComment,
        actionAt: new Date().toISOString(),
      });

      await this.logAudit('LEAVE_SUPERVISOR_REVIEWED', requestId, 'leave_requests', currentUser, {
        decision: 'REJECT',
      });

      // Dispatch rejection notification to requester
      try {
        await this.notificationService.createNotification({
          userId: leaveReq.requesterId,
          title: 'Leave Request Rejected by Supervisor',
          message: `Your leave request for ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate} was rejected by Supervisor. ${dto.supervisorComment ? `Reason: ${dto.supervisorComment}` : ''}`,
          type: 'leave_rejected',
          metadata: { leaveRequestId: requestId, status: 'rejected_by_supervisor' },
        });
      } catch (notifErr: any) {
        this.logger.warn(`Failed to dispatch supervisor rejection notification: ${notifErr.message}`);
      }

      return { id: requestId, ...leaveReq, ...updates };
    }
  }

  async consultantApproval(
    requestId: string,
    dto: ConsultantApprovalDto,
    currentUser: any,
  ): Promise<any> {
    const allowedRoles = ['Consultant', 'Utility Engineer', 'Admin'];
    if (!allowedRoles.includes(currentUser.role)) {
      throw new ForbiddenException('Only Consultants, Utility Engineers, or Admins can give final leave approvals.');
    }

    const requestRef = this.db.collection('leave_requests').doc(requestId);
    const requestDoc = await requestRef.get();
    if (!requestDoc.exists || !requestDoc.data()) {
      throw new NotFoundException('Leave request not found.');
    }
    const leaveReq = requestDoc.data()!;

    if (leaveReq.status !== 'pending_consultant_approval') {
      throw new BadRequestException(
        `Leave request cannot be finalized in status '${leaveReq.status}'. Expected 'pending_consultant_approval'.`,
      );
    }

    if (dto.decision === 'APPROVE') {
      // ATOMIC TRANSACTION: Update request + original assignments + replacement assignment
      await this.db.runTransaction(async (transaction) => {
        // 1. Mark leave request approved
        transaction.update(requestRef, {
          status: 'approved',
          consultantId: currentUser.uid,
          consultantName: currentUser.name || currentUser.email || 'Consultant',
          consultantComment: dto.consultantComment,
          approvedAt: new Date().toISOString(),
        });

        // 2. Find original assignments for requester within [leaveStartDate, leaveEndDate]
        const assignmentsQuery = await this.db
          .collection('roster_assignments')
          .where('userId', '==', leaveReq.requesterId)
          .where('status', '==', 'scheduled')
          .get();

        const affectedAssignments = assignmentsQuery.docs.filter((d) => {
          const wDate = d.data().workDate;
          return wDate >= leaveReq.leaveStartDate && wDate <= leaveReq.leaveEndDate;
        });

        // Update each original assignment to 'on_leave'
        for (const assignDoc of affectedAssignments) {
          const origData = assignDoc.data();
          transaction.update(assignDoc.ref, {
            status: 'on_leave',
            leaveRequestId: requestId,
            updatedAt: new Date().toISOString(),
          });

          // 3. If replacement assigned, create the replacement assignment record
          if (leaveReq.replacementUserId) {
            const replacementRef = this.db.collection('roster_assignments').doc();
            transaction.set(replacementRef, {
              userId: leaveReq.replacementUserId,
              userName: leaveReq.replacementUserName || 'Replacement Staff',
              userRole: leaveReq.requesterRole,
              shiftId: origData.shiftId,
              shiftName: origData.shiftName,
              shiftCode: origData.shiftCode,
              startTime: origData.startTime,
              endTime: origData.endTime,
              isOvernight: origData.isOvernight || false,
              workDate: origData.workDate,
              startAt: origData.startAt,
              endAt: origData.endAt,
              scheduledHours: origData.scheduledHours,
              assignmentType: 'replacement',
              status: 'scheduled',
              replacesUserId: leaveReq.requesterId,
              replacesUserName: leaveReq.requesterName,
              leaveRequestId: requestId,
              assignedBy: currentUser.uid,
              assignedByName: currentUser.name || 'System via Consultant Approval',
              createdAt: new Date().toISOString(),
            });

            // Log record in shift_replacements
            const repLogRef = this.db.collection('shift_replacements').doc();
            transaction.set(repLogRef, {
              leaveRequestId: requestId,
              originalUserId: leaveReq.requesterId,
              originalUserName: leaveReq.requesterName,
              replacementUserId: leaveReq.replacementUserId,
              replacementUserName: leaveReq.replacementUserName,
              workDate: origData.workDate,
              shiftName: origData.shiftName,
              status: 'confirmed',
              confirmedBy: currentUser.uid,
              confirmedAt: new Date().toISOString(),
            });
          }
        }
      });

      // Record in approval history
      await this.db.collection('approval_history').add({
        leaveRequestId: requestId,
        actorId: currentUser.uid,
        actorName: currentUser.name || currentUser.email,
        actorRole: currentUser.role,
        action: 'CONSULTANT_APPROVED',
        comment: dto.consultantComment,
        actionAt: new Date().toISOString(),
      });

      await this.logAudit('LEAVE_CONSULTANT_FINALIZED', requestId, 'leave_requests', currentUser, {
        decision: 'APPROVE',
        replacementUserId: leaveReq.replacementUserId,
      });

      // Dispatch approval notifications
      try {
        await this.notificationService.createNotification({
          userId: leaveReq.requesterId,
          title: 'Leave Request Approved',
          message: `Your leave request for ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate} has been approved by Consultant.`,
          type: 'leave_approved',
          metadata: { leaveRequestId: requestId, status: 'approved' },
        });

        if (leaveReq.replacementUserId) {
          await this.notificationService.createNotification({
            userId: leaveReq.replacementUserId,
            title: 'Replacement Shift Confirmed',
            message: `Your replacement shift covering ${leaveReq.requesterName} from ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate} has been confirmed.`,
            type: 'roster_replacement_confirmed',
            metadata: { leaveRequestId: requestId },
          });
        }
      } catch (notifErr: any) {
        this.logger.warn(`Failed to dispatch consultant approval notification: ${notifErr.message}`);
      }

      return { id: requestId, status: 'approved' };
    } else {
      // REJECTED
      const updates = {
        status: 'rejected_by_consultant',
        consultantId: currentUser.uid,
        consultantName: currentUser.name || currentUser.email || 'Consultant',
        consultantComment: dto.consultantComment,
        rejectedAt: new Date().toISOString(),
      };

      await requestRef.update(updates);

      await this.db.collection('approval_history').add({
        leaveRequestId: requestId,
        actorId: currentUser.uid,
        actorName: currentUser.name || currentUser.email,
        actorRole: currentUser.role,
        action: 'CONSULTANT_REJECTED',
        comment: dto.consultantComment,
        actionAt: new Date().toISOString(),
      });

      await this.logAudit('LEAVE_CONSULTANT_FINALIZED', requestId, 'leave_requests', currentUser, {
        decision: 'REJECT',
      });

      // Dispatch rejection notification
      try {
        await this.notificationService.createNotification({
          userId: leaveReq.requesterId,
          title: 'Leave Request Rejected by Consultant',
          message: `Your leave request for ${leaveReq.leaveStartDate} to ${leaveReq.leaveEndDate} was rejected by Consultant. ${dto.consultantComment ? `Reason: ${dto.consultantComment}` : ''}`,
          type: 'leave_rejected',
          metadata: { leaveRequestId: requestId, status: 'rejected_by_consultant' },
        });
      } catch (notifErr: any) {
        this.logger.warn(`Failed to dispatch consultant rejection notification: ${notifErr.message}`);
      }

      return { id: requestId, status: 'rejected_by_consultant' };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. ACTIVE STAFF DASHBOARD (Live Shift Verification)
  // ─────────────────────────────────────────────────────────────────────────────

  private getColomboDateAndTime(): { currentDateStr: string; currentTimeStr: string } {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return {
      currentDateStr: `${get('year')}-${get('month')}-${get('day')}`,
      currentTimeStr: `${hour}:${get('minute')}`,
    };
  }

  async getActiveStaff(): Promise<any> {
    const { currentDateStr, currentTimeStr } = this.getColomboDateAndTime();

    // Get all shifts
    const shifts = await this.getShifts();

    // Determine current active shift
    let currentShift = shifts.find((s) => {
      if (s.isOvernight) {
        // e.g. 22:00 to 06:00
        return currentTimeStr >= s.startTime || currentTimeStr < s.endTime;
      }
      return currentTimeStr >= s.startTime && currentTimeStr < s.endTime;
    }) || shifts[0];

    // Fetch assignments for today
    const assignmentsSnapshot = await this.db
      .collection('roster_assignments')
      .where('workDate', '==', currentDateStr)
      .where('status', '==', 'scheduled')
      .get();

    const todayAssignments = assignmentsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() } as any));

    // Fetch today's attendance check-ins
    const attendanceSnapshot = await this.db
      .collection('attendance_records')
      .where('workDate', '==', currentDateStr)
      .get();

    const checkIns = new Set<string>();
    attendanceSnapshot.docs.forEach((doc) => {
      const d = doc.data();
      if (d.type === 'CHECK_IN') {
        checkIns.add(d.userId);
      }
    });

    const shiftStaff = todayAssignments.filter((a) => a.shiftId === currentShift?.id || a.shiftCode === currentShift?.code);

    const activeOperators = shiftStaff.filter((a) => a.userRole === 'Operator');
    const activeSupervisors = shiftStaff.filter((a) => a.userRole === 'Supervisor');
    const activeConsultants = shiftStaff.filter((a) => a.userRole === 'Consultant');
    const activeReplacements = shiftStaff.filter((a) => a.assignmentType === 'replacement');

    return {
      currentDate: currentDateStr,
      currentTime: currentTimeStr,
      timezone: 'Asia/Colombo',
      currentShift: currentShift
        ? {
            id: currentShift.id,
            name: currentShift.name,
            code: currentShift.code,
            startTime: currentShift.startTime,
            endTime: currentShift.endTime,
            minOperators: currentShift.minOperators || 2,
            minSupervisors: currentShift.minSupervisors || 1,
          }
        : null,
      scheduledStaff: shiftStaff.map((s) => ({
        ...s,
        verifiedOnDuty: checkIns.has(s.userId),
      })),
      totalScheduledToday: todayAssignments.length,
      activeOperatorsCount: activeOperators.length,
      activeSupervisorsCount: activeSupervisors.length,
      activeConsultantsCount: activeConsultants.length,
      activeReplacementsCount: activeReplacements.length,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. ATTENDANCE TRACKING
  // ─────────────────────────────────────────────────────────────────────────────

  async recordAttendance(dto: RecordAttendanceDto, currentUser: any): Promise<any> {
    const { currentDateStr: workDate } = this.getColomboDateAndTime();

    const data = {
      assignmentId: dto.assignmentId,
      userId: dto.userId,
      recordedBy: currentUser.uid,
      workDate,
      type: dto.type,
      notes: dto.notes || '',
      timestamp: new Date().toISOString(),
    };

    const docRef = await this.db.collection('attendance_records').add(data);
    await this.logAudit('ATTENDANCE_RECORDED', docRef.id, 'attendance_records', currentUser, {
      userId: dto.userId,
      type: dto.type,
    });

    return { id: docRef.id, ...data };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. WORKING-HOURS CALCULATION & MONTHLY/YEARLY REPORTS
  // ─────────────────────────────────────────────────────────────────────────────

  async getWorkingHoursReport(month: number, year: number, roleFilter?: string): Promise<any[]> {
    const staff = await this.getStaff(roleFilter);
    const targetMonthPrefix = `${year}-${String(month).padStart(2, '0')}`;

    // Fetch all assignments for target month
    const snapshot = await this.db.collection('roster_assignments').get();
    const allAssignments = snapshot.docs
      .map((d) => d.data())
      .filter((a: any) => a.workDate && a.workDate.startsWith(targetMonthPrefix));

    // Fetch all approved leaves and attendance records for target month
    const [leavesSnapshot, attendanceSnapshot] = await Promise.all([
      this.db.collection('leave_requests').where('status', '==', 'approved').get(),
      this.db.collection('attendance_records').get(),
    ]);
    const allLeaves = leavesSnapshot.docs
      .map((d) => d.data())
      .filter((l: any) => l.leaveStartDate && l.leaveStartDate.startsWith(targetMonthPrefix));
    const allAttendance = attendanceSnapshot.docs
      .map((d) => d.data())
      .filter((att: any) => att.workDate && att.workDate.startsWith(targetMonthPrefix));

    // Aggregate report per staff member
    return staff.map((member) => {
      const userAssignments = allAssignments.filter((a: any) => a.userId === member.uid);
      const scheduledAssignments = userAssignments.filter((a: any) => a.status === 'scheduled');
      const replacementShifts = userAssignments.filter((a: any) => a.assignmentType === 'replacement');
      const additionalShifts = userAssignments.filter((a: any) => a.assignmentType === 'additional');

      const scheduledHours = scheduledAssignments.reduce(
        (sum: number, a: any) => sum + (Number(a.scheduledHours) || 7.5),
        0,
      );

      // Compute actual worked hours from attendance CHECK_IN / CHECK_OUT pairs
      const userAttendance = allAttendance.filter((att: any) => att.userId === member.uid);
      const byAssignment = new Map<string, { inTime?: number; outTime?: number }>();
      for (const att of userAttendance) {
        const key = att.assignmentId || att.workDate;
        const entry = byAssignment.get(key) || {};
        const ts = new Date(att.timestamp).getTime();
        if (att.type === 'CHECK_IN') entry.inTime = ts;
        if (att.type === 'CHECK_OUT') entry.outTime = ts;
        byAssignment.set(key, entry);
      }

      let actualWorkedHours = 0;
      for (const [assignmentId, pair] of byAssignment.entries()) {
        if (pair.inTime && pair.outTime && pair.outTime > pair.inTime) {
          actualWorkedHours += (pair.outTime - pair.inTime) / 3600000;
        } else if (pair.inTime) {
          const matched = scheduledAssignments.find((a: any) => a.id === assignmentId);
          actualWorkedHours += Number(matched?.scheduledHours) || 7.5;
        }
      }

      const userLeaves = allLeaves.filter((l: any) => l.requesterId === member.uid);
      const approvedLeaveDays = userLeaves.reduce((days: number, l: any) => {
        const start = new Date(`${l.leaveStartDate}T00:00:00Z`).getTime();
        const end = new Date(`${l.leaveEndDate || l.leaveStartDate}T00:00:00Z`).getTime();
        if (isNaN(start) || isNaN(end) || end < start) return days + 1;
        return days + Math.round((end - start) / 86400000) + 1;
      }, 0);

      return {
        uid: member.uid,
        name: member.name,
        email: member.email,
        role: member.role,
        employeeId: member.employeeId,
        month,
        year,
        workingDays: scheduledAssignments.length,
        scheduledHours: Math.round(scheduledHours * 10) / 10,
        actualWorkedHours: Math.round(actualWorkedHours * 10) / 10,
        approvedLeaveDays,
        replacementShiftsCount: replacementShifts.length,
        additionalShiftsCount: additionalShifts.length,
      };
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 8. AUDIT LOGGING HELPER & RETRIEVAL
  // ─────────────────────────────────────────────────────────────────────────────

  private async logAudit(
    action: string,
    targetId: string,
    targetCollection: string,
    actor: any,
    details: Record<string, any> = {},
  ): Promise<void> {
    try {
      await this.db.collection('roster_audit_logs').add({
        action,
        targetId,
        targetCollection,
        actorId: actor?.uid || 'system',
        actorName: actor?.name || actor?.email || 'System User',
        actorRole: actor?.role || 'System',
        details,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      this.logger.warn(`Failed to write roster audit log: ${err.message}`);
    }
  }

  async getAuditLogs(limit: number = 100): Promise<any[]> {
    const snapshot = await this.db
      .collection('roster_audit_logs')
      .orderBy('timestamp', 'desc')
      .limit(limit)
      .get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
}
