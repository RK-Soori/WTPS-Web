import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { FirebaseService } from '../firebase/firebase.service';

export interface AlertPayload {
  type: 'compliance_violation' | 'low_stock' | 'critical_stock';
  subject: string;
  body: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  private transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: Number(process.env.SMTP_PORT) || 2525,
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  });

  constructor(private readonly firebaseService: FirebaseService) {}

  // ── Fetch all Admin email addresses from Firestore ────────────────────────
  private async getAdminEmails(): Promise<string[]> {
    try {
      const snapshot = await this.firebaseService.db
        .collection('users')
        .where('role', '==', 'Admin')
        .where('status', '==', 'Approved')
        .get();

      const emails: string[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.email) emails.push(data.email);
      });
      return emails;
    } catch (err: any) {
      this.logger.warn(`Could not fetch admin emails: ${err.message}`);
      return [];
    }
  }

  // ── Core send method ──────────────────────────────────────────────────────
  private async sendEmail(to: string[], subject: string, html: string): Promise<void> {
    if (!to.length) {
      this.logger.warn('No admin recipients found — skipping email notification.');
      return;
    }
    if (!process.env.SMTP_USER || process.env.SMTP_USER === 'dummy_user') {
      this.logger.warn('SMTP credentials not configured — skipping email notification.');
      return;
    }

    try {
      const info = await this.transporter.sendMail({
        from: `"WTPS Alert System" <${process.env.SMTP_USER}>`,
        to: to.join(', '),
        subject,
        html,
      });
      this.logger.log(`Alert email sent: ${info.messageId} → ${to.join(', ')}`);
    } catch (err: any) {
      this.logger.error(`Failed to send alert email: ${err.message}`);
    }
  }

  // ── Compliance Violation Alert ────────────────────────────────────────────
  async sendViolationAlert(record: {
    parameterName: string;
    measuredValue: number;
    permissibleLimit: number;
    unit: string;
    recordedBy: string;
    timestamp: string;
  }): Promise<void> {
    const adminEmails = await this.getAdminEmails();
    const subject = `🚨 WTPS ALERT: Compliance Violation — ${record.parameterName}`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
        <div style="background:#dc2626;padding:20px 24px">
          <h2 style="color:#fff;margin:0;font-size:18px">⚠️ Compliance Violation Detected</h2>
          <p style="color:#fecaca;margin:4px 0 0;font-size:13px">Wastewater Treatment Plant System</p>
        </div>
        <div style="padding:24px">
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr style="background:#fef2f2"><td style="padding:10px 14px;font-weight:600;color:#374151;width:40%">Parameter</td><td style="padding:10px 14px;color:#111">${record.parameterName}</td></tr>
            <tr><td style="padding:10px 14px;font-weight:600;color:#374151">Measured Value</td><td style="padding:10px 14px;color:#dc2626;font-weight:700">${record.measuredValue} ${record.unit}</td></tr>
            <tr style="background:#fef2f2"><td style="padding:10px 14px;font-weight:600;color:#374151">Permissible Limit</td><td style="padding:10px 14px;color:#111">${record.permissibleLimit} ${record.unit}</td></tr>
            <tr><td style="padding:10px 14px;font-weight:600;color:#374151">Recorded By</td><td style="padding:10px 14px;color:#111">${record.recordedBy}</td></tr>
            <tr style="background:#fef2f2"><td style="padding:10px 14px;font-weight:600;color:#374151">Timestamp</td><td style="padding:10px 14px;color:#111">${new Date(record.timestamp).toLocaleString()}</td></tr>
          </table>
          <p style="margin-top:20px;padding:12px 16px;background:#fef2f2;border-left:4px solid #dc2626;border-radius:4px;font-size:13px;color:#7f1d1d">
            Immediate corrective action is required. Log in to the WTPS portal to review and respond.
          </p>
        </div>
        <div style="padding:12px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280">
          This is an automated alert from the WTPS Management System. Do not reply to this email.
        </div>
      </div>`;

    await this.sendEmail(adminEmails, subject, html);
  }

  // ── Low Stock / Critical Inventory Alert ─────────────────────────────────
  async sendLowStockAlert(item: {
    itemName: string;
    category: string;
    quantity: number;
    unit: string;
    minThreshold: number;
    status: string;
    updatedBy: string;
  }): Promise<void> {
    const adminEmails = await this.getAdminEmails();
    const isCritical = item.status === 'Critical';
    const accentColor = isCritical ? '#dc2626' : '#d97706';
    const emoji = isCritical ? '🔴' : '🟡';
    const subject = `${emoji} WTPS ALERT: ${item.status} Inventory — ${item.itemName}`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
        <div style="background:${accentColor};padding:20px 24px">
          <h2 style="color:#fff;margin:0;font-size:18px">${emoji} Inventory ${item.status} Alert</h2>
          <p style="color:#fef3c7;margin:4px 0 0;font-size:13px">Wastewater Treatment Plant System</p>
        </div>
        <div style="padding:24px">
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr style="background:#fffbeb"><td style="padding:10px 14px;font-weight:600;color:#374151;width:40%">Item</td><td style="padding:10px 14px;color:#111">${item.itemName}</td></tr>
            <tr><td style="padding:10px 14px;font-weight:600;color:#374151">Category</td><td style="padding:10px 14px;color:#111">${item.category}</td></tr>
            <tr style="background:#fffbeb"><td style="padding:10px 14px;font-weight:600;color:#374151">Current Quantity</td><td style="padding:10px 14px;color:${accentColor};font-weight:700">${item.quantity} ${item.unit}</td></tr>
            <tr><td style="padding:10px 14px;font-weight:600;color:#374151">Minimum Threshold</td><td style="padding:10px 14px;color:#111">${item.minThreshold} ${item.unit}</td></tr>
            <tr style="background:#fffbeb"><td style="padding:10px 14px;font-weight:600;color:#374151">Status</td><td style="padding:10px 14px;font-weight:700;color:${accentColor}">${item.status}</td></tr>
            <tr><td style="padding:10px 14px;font-weight:600;color:#374151">Updated By</td><td style="padding:10px 14px;color:#111">${item.updatedBy}</td></tr>
          </table>
          <p style="margin-top:20px;padding:12px 16px;background:#fffbeb;border-left:4px solid ${accentColor};border-radius:4px;font-size:13px;color:#78350f">
            Please arrange for restocking as soon as possible to prevent treatment disruptions.
          </p>
        </div>
        <div style="padding:12px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280">
          This is an automated alert from the WTPS Management System. Do not reply to this email.
        </div>
      </div>`;

    await this.sendEmail(adminEmails, subject, html);
  }

  // ── In-App Notifications (Firestore) ──────────────────────────────────────

  /**
   * Create an in-app notification stored in Firestore.
   * Notifications are created with isRead: false and readAt: null.
   */
  async createNotification(payload: {
    userId: string;
    title: string;
    message: string;
    type?: string;
    metadata?: Record<string, any>;
  }): Promise<{ id: string; [key: string]: any }> {
    const notifData = {
      userId: payload.userId,
      title: payload.title,
      message: payload.message,
      type: payload.type || 'system',
      metadata: payload.metadata || {},
      isRead: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    };

    const docRef = await this.firebaseService.db.collection('notifications').add(notifData);
    this.logger.log(`Created in-app notification ${docRef.id} for user ${payload.userId}`);
    return { id: docRef.id, ...notifData };
  }

  /**
   * Fetch all notifications for a specific user.
   * Preserves full notification history (both unread and read items).
   * Note: Users only receive their own notifications.
   */
  async getUserNotifications(userId: string): Promise<any[]> {
    try {
      const snapshot = await this.firebaseService.db
        .collection('notifications')
        .where('userId', '==', userId)
        .get();

      const notifications: any[] = [];
      snapshot.forEach((doc) => {
        notifications.push({ id: doc.id, ...doc.data() });
      });

      // Order descending by creation date
      return notifications.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    } catch (err: any) {
      this.logger.error(`Failed to fetch notifications for user ${userId}: ${err.message}`);
      return [];
    }
  }

  /**
   * Mark a notification as read.
   * Security & Privacy: Ensures that users can ONLY mark their own notifications as read.
   * Does NOT broadcast or send any read-receipt to administrators.
   */
  async markAsRead(notificationId: string, requestingUserId: string): Promise<any> {
    const docRef = this.firebaseService.db.collection('notifications').doc(notificationId);
    const doc = await docRef.get();

    if (!doc.exists) {
      throw new NotFoundException('Notification not found.');
    }

    const data = doc.data();

    // Security check: recipient can only mark their own notification as read
    if (data?.userId !== requestingUserId) {
      throw new ForbiddenException('You can only mark your own notifications as read.');
    }

    if (data?.isRead) {
      // Already read, return existing state
      return { id: notificationId, ...data };
    }

    const updates = {
      isRead: true,
      readAt: new Date().toISOString(),
    };

    await docRef.update(updates);
    this.logger.log(`Notification ${notificationId} marked as read by user ${requestingUserId}`);

    return { id: notificationId, ...data, ...updates };
  }
}

