import { Test, TestingModule } from '@nestjs/testing';
import { OperatorLogController } from './operator-log.controller';
import { OperatorLogService } from './operator-log.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('OperatorLogController', () => {
  let controller: OperatorLogController;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
    },
    auth: {
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'mock-uid' }),
    },
  };

  const mockOperatorLogService = {
    submitLog: jest.fn(),
    getLogs: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OperatorLogController],
      providers: [
        { provide: OperatorLogService, useValue: mockOperatorLogService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    controller = module.get<OperatorLogController>(OperatorLogController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
