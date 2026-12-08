import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { FirebaseService } from '../../firebase/firebase.service';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly firebaseService: FirebaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('No authorization token provided.');
    }

    const token = authHeader.split('Bearer ')[1];

    try {
      const decodedToken = await this.firebaseService.auth.verifyIdToken(token);
      const uid = decodedToken.uid;
      const email = decodedToken.email || '';
      const name = decodedToken.name || email.split('@')[0];

      // Fetch user profile from Firestore `users` collection
      const userDoc = await this.firebaseService.db.collection('users').doc(uid).get();

      if (userDoc.exists) {
        const userData = userDoc.data();
        request.user = {
          uid,
          email: userData?.email || email,
          name: userData?.name || name,
          role: userData?.role || 'None',
          status: userData?.status || 'Pending',
          ...userData,
        };
      } else {
        // Default pending user state if not in Firestore yet
        request.user = {
          uid,
          email,
          name,
          role: 'None',
          status: 'Pending',
        };
      }

      return true;
    } catch (error) {
      throw new UnauthorizedException(`Authentication failed: ${error.message}`);
    }
  }
}
