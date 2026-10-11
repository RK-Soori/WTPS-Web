import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('DashboardService', () => {
  let service: DashboardService;

  const mockFirebaseService = {
    db: {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
