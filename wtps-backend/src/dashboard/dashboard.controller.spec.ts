import { Test, TestingModule } from '@nestjs/testing';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('DashboardController', () => {
  let controller: DashboardController;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
    },
    auth: {
      verifyIdToken: jest.fn().mockResolvedValue({ uid: 'mock-uid' }),
    },
  };

  const mockDashboardService = {
    getOverviewMetrics: jest.fn(),
    getWeeklyTrends: jest.fn(),
    getSystemHealth: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    controller = module.get<DashboardController>(DashboardController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
