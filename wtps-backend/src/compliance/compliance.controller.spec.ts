import { Test, TestingModule } from '@nestjs/testing';
import { ComplianceController } from './compliance.controller';
import { ComplianceService } from './compliance.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('ComplianceController', () => {
  let controller: ComplianceController;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
    },
    auth: {
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'mock-uid' }),
    },
  };

  const mockComplianceService = {
    createRecord: jest.fn(),
    getRecords: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ComplianceController],
      providers: [
        { provide: ComplianceService, useValue: mockComplianceService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    controller = module.get<ComplianceController>(ComplianceController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
