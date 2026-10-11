import { Injectable, BadRequestException, NotFoundException, Logger, UnauthorizedException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { RegisterDto } from './dto/register.dto';
import { MailService } from '../mail/mail.service';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  isVerified: boolean;
  failedLoginAttempts: number;
  otpCode?: string | null;
  otpExpiresAt?: string | null;
  phoneNumber?: string;
  createdAt: string;
  updatedAt?: string;
  // NOTE: rawPassword intentionally removed — passwords are stored only in Firebase Auth
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly mailService: MailService,
  ) {}

  // Generate 6-digit OTP
  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async registerUser(dto: RegisterDto, customUid?: string): Promise<UserProfile> {
    let uid = customUid;

    if (!uid) {
      // Only attempt Firebase Auth creation if uid not provided
      // (When frontend registers first, uid is already set)
      try {
        const userRecord = await this.firebaseService.auth.createUser({
          email: dto.email,
          password: dto.password,
          displayName: dto.name,
        });
        uid = userRecord.uid;
      } catch (error: any) {
        this.logger.error(`Firebase Auth creation failed: ${error.message}`);
        if (error.code === 'auth/email-already-exists') {
          // User already exists in Firebase Auth — look up their UID to sync Firestore
          try {
            const existingUser = await this.firebaseService.auth.getUserByEmail(dto.email);
            uid = existingUser.uid;
            this.logger.log(`User already exists in Firebase Auth, syncing Firestore for uid: ${uid}`);
          } catch (lookupError: any) {
            throw new BadRequestException('Email is already registered. Please log in.');
          }
        } else if (error.code === 'auth/weak-password') {
          throw new BadRequestException('The provided password is too weak.');
        } else {
          throw new BadRequestException(error.message);
        }
      }
    }

    const assignedRole = dto.requestedRole && dto.requestedRole !== 'None' ? dto.requestedRole : 'None';
    const assignedStatus = assignedRole === 'None' ? 'Pending' : 'Approved';

    const newUser: UserProfile = {
      uid,
      name: dto.name,
      email: dto.email,
      phoneNumber: dto.phoneNumber,
      role: assignedRole,
      status: assignedStatus,
      isVerified: true, // OTP verification removed — auto-verified
      failedLoginAttempts: 0,
      createdAt: new Date().toISOString(),
    };

    await this.firebaseService.db.collection('users').doc(uid).set(newUser, { merge: true });

    if (assignedRole !== 'None') {
      await this.firebaseService.setUserRole(uid, assignedRole).catch((e) => {
        this.logger.warn(`Set custom claims notice: ${e.message}`);
      });
    }

    // Mark email as verified in Firebase Auth as well
    try {
      await this.firebaseService.auth.updateUser(uid, { emailVerified: true });
    } catch {}

    return newUser;
  }

  async verifyEmailOtp(email: string, otpCode: string): Promise<UserProfile> {
    const usersSnapshot = await this.firebaseService.db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) {
      throw new NotFoundException('User not found.');
    }
    const doc = usersSnapshot.docs[0];
    const user = doc.data() as UserProfile;
    await doc.ref.update({ isVerified: true, updatedAt: new Date().toISOString() });
    return { ...user, isVerified: true };
  }

  async resendVerificationOtp(email: string): Promise<{ message: string; cooldownSeconds: number }> {
    return { message: 'Email verification is not required.', cooldownSeconds: 0 };
  }


  async recordFailedLogin(email: string): Promise<{ locked: boolean }> {
    const usersSnapshot = await this.firebaseService.db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) {
      // Don't leak if user exists
      return { locked: false };
    }
    
    const doc = usersSnapshot.docs[0];
    const user = doc.data() as UserProfile;
    
    const newAttempts = (user.failedLoginAttempts || 0) + 1;
    let locked = false;

    if (newAttempts >= 4) {
      locked = true;
      // Auto-trigger password reset flow if locked
      await this.forgotPassword(email);
    } else {
      await doc.ref.update({ failedLoginAttempts: newAttempts });
    }

    return { locked };
  }

  async resetFailedLogin(email: string): Promise<void> {
    const usersSnapshot = await this.firebaseService.db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) return;
    
    const doc = usersSnapshot.docs[0];
    const user = doc.data() as UserProfile;

    if (user.failedLoginAttempts > 0) {
      await doc.ref.update({ failedLoginAttempts: 0 });
    }
  }

  async forgotPassword(email: string): Promise<void> {
    const usersSnapshot = await this.firebaseService.db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) {
      // Silently fail to not leak user info
      return;
    }
    const doc = usersSnapshot.docs[0];
    
    const otpCode = this.generateOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 mins

    await doc.ref.update({
      otpCode,
      otpExpiresAt,
      // We don't reset failedLoginAttempts until they successfully reset password
    });

    await this.mailService.sendPasswordResetOtpEmail(email, otpCode);
  }

  async resetPassword(email: string, otpCode: string, newPassword: string): Promise<void> {
    const usersSnapshot = await this.firebaseService.db.collection('users').where('email', '==', email).get();
    if (usersSnapshot.empty) {
      throw new NotFoundException('User not found.');
    }
    
    const doc = usersSnapshot.docs[0];
    const user = doc.data() as UserProfile;

    if (user.otpCode !== otpCode) {
      throw new BadRequestException('Invalid OTP.');
    }

    if (!user.otpExpiresAt || new Date(user.otpExpiresAt) < new Date()) {
      throw new BadRequestException('OTP has expired.');
    }

    // Update password in Firebase Auth securely
    try {
      await this.firebaseService.auth.updateUser(user.uid, { password: newPassword });
    } catch (error: any) {
      this.logger.error(`Firebase Auth password update failed: ${error.message}`);
      if (error.code === 'auth/weak-password') {
        throw new BadRequestException('The provided password is too weak.');
      } else {
        throw new BadRequestException(error.message);
      }
    }

    // Reset OTP and failed attempts in Firestore
    await doc.ref.update({
      otpCode: null,
      otpExpiresAt: null,
      failedLoginAttempts: 0,
      updatedAt: new Date().toISOString(),
    });
  }

  async syncUser(uid: string, name: string, email: string): Promise<UserProfile> {
    const docRef = this.firebaseService.db.collection('users').doc(uid);
    const doc = await docRef.get();

    if (doc.exists) {
      return doc.data() as UserProfile;
    }

    const newUser: UserProfile = {
      uid,
      name: name || email.split('@')[0],
      email,
      role: 'None',
      status: 'Pending',
      isVerified: true,
      failedLoginAttempts: 0,
      createdAt: new Date().toISOString(),
    };

    await docRef.set(newUser);
    return newUser;
  }

  async getMe(uid: string): Promise<UserProfile> {
    const docRef = this.firebaseService.db.collection('users').doc(uid);
    let doc = await docRef.get();
    
    if (!doc.exists) {
      // Fallback: If user exists in Firebase Auth but missing in Firestore, sync them
      try {
        const authUser = await this.firebaseService.auth.getUser(uid);
        await this.syncUser(uid, authUser.displayName || '', authUser.email || '');
        doc = await docRef.get();
      } catch (e) {
        throw new NotFoundException('User profile not found.');
      }
    }
    
    const user = doc.data() as UserProfile;
    user.isVerified = true;
    return user;
  }

  async getAllUsers(): Promise<UserProfile[]> {
    const snapshot = await this.firebaseService.db.collection('users').get();
    const users: UserProfile[] = [];
    snapshot.forEach((doc) => {
      users.push(doc.data() as UserProfile);
    });
    return users.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getProfileOnly(uid: string): Promise<UserProfile | null> {
    // Read-only profile fetch — does NOT trigger OTP resend for unverified users
    const docRef = this.firebaseService.db.collection('users').doc(uid);
    const doc = await docRef.get();
    if (!doc.exists) {
      return null;
    }
    return doc.data() as UserProfile;
  }

  async updateUserRole(targetUid: string, newRole: string): Promise<UserProfile> {
    const docRef = this.firebaseService.db.collection('users').doc(targetUid);
    const doc = await docRef.get();

    if (!doc.exists) {
      throw new NotFoundException(`User with ID ${targetUid} not found.`);
    }

    // Set custom user claim in Firebase Auth & update Firestore user document
    await this.firebaseService.setUserRole(targetUid, newRole);

    const updated = await docRef.get();
    return updated.data() as UserProfile;
  }
}
