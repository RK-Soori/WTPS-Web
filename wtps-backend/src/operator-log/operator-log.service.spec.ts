import { Test, TestingModule } from '@nestjs/testing';
import { OperatorLogService } from './operator-log.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('OperatorLogService', () => {
  let service: OperatorLogService;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
      get: jest.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
      set: jest.fn().mockResolvedValue({}),
      add: jest.fn().mockResolvedValue({ id: 'mock-id' }),
    },
    auth: {
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'mock-uid' }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OperatorLogService,
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    service = module.get<OperatorLogService>(OperatorLogService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
