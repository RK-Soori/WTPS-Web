import { Test, TestingModule } from '@nestjs/testing';
import { ComplianceService } from './compliance.service';
import { FirebaseService } from '../firebase/firebase.service';
import { NotificationService } from '../notification/notification.service';

describe('ComplianceService', () => {
  let service: ComplianceService;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
    },
  };

  const mockNotificationService = {
    sendComplianceAlert: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ComplianceService,
        { provide: FirebaseService, useValue: mockFirebaseService },
        { provide: NotificationService, useValue: mockNotificationService },
      ],
    }).compile();

    service = module.get<ComplianceService>(ComplianceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
