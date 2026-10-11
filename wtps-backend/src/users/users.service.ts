import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';

@Injectable()
export class UsersService {
  constructor(private readonly firebaseService: FirebaseService) {}

  async findAll() {
    const snapshot = await this.firebaseService.db.collection('users').get();
    const users: any[] = [];
    snapshot.forEach((doc) => users.push(doc.data()));
    return users.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async create(dto: any) {
    // 1. Create in Firebase Auth
    const userRecord = await this.firebaseService.auth.createUser({
      email: dto.email,
      password: dto.password,
      displayName: dto.name,
    });

    const uid = userRecord.uid;
    const status = dto.role === 'None' || dto.role === 'Pending' ? 'Pending' : 'Approved';

    // 2. Create in Firestore
    const newUser = {
      uid,
      name: dto.name,
      email: dto.email,
      phoneNumber: dto.phoneNumber || null,
      role: dto.role,
      status,
      isVerified: true, // OTP verification removed
      failedLoginAttempts: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.firebaseService.db.collection('users').doc(uid).set(newUser);

    // 3. Set Custom Claim
    if (dto.role !== 'None') {
      await this.firebaseService.setUserRole(uid, dto.role);
    }

    return newUser;
  }

  async findOne(uid: string) {
    const doc = await this.firebaseService.db.collection('users').doc(uid).get();
    if (!doc.exists) {
      throw new NotFoundException('User not found.');
    }
    return doc.data();
  }

  async updateRole(uid: string, role: string) {
    const docRef = this.firebaseService.db.collection('users').doc(uid);
    const doc = await docRef.get();
    if (!doc.exists) {
      throw new NotFoundException('User not found.');
    }
    const status = role === 'None' || role === 'Pending' ? 'Pending' : 'Approved';
    await docRef.update({ role, status, updatedAt: new Date().toISOString() });
    const updated = await docRef.get();
    return updated.data();
  }

  /**
   * Reset a user's password via Firebase Admin SDK.
   * Password is updated in Firebase Auth only — never persisted to Firestore.
   */
  async resetPassword(uid: string, newPassword: string): Promise<{ message: string }> {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long.');
    }
    try {
      await this.firebaseService.auth.updateUser(uid, { password: newPassword });
      return { message: 'Password updated successfully in Firebase Auth.' };
    } catch (error: any) {
      throw new BadRequestException(`Failed to update password: ${error.message}`);
    }
  }

  async remove(uid: string) {
    // Delete from Firebase Auth
    try {
      await this.firebaseService.auth.deleteUser(uid);
    } catch (e: any) {
      // If user not found in Auth, we can still proceed to delete from Firestore
      if (e.code !== 'auth/user-not-found') {
        throw e;
      }
    }

    // Delete from Firestore
    await this.firebaseService.db.collection('users').doc(uid).delete();
    return { success: true, message: `User ${uid} deleted completely.` };
  }
}
