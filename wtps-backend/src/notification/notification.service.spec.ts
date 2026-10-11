import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from './notification.service';
import { FirebaseService } from '../firebase/firebase.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('NotificationService', () => {
  let service: NotificationService;
  let mockDb: any;
  let mockCollection: any;
  let mockDoc: any;

  beforeEach(async () => {
    mockDoc = {
      get: jest.fn(),
      update: jest.fn().mockResolvedValue(true),
    };

    mockCollection = {
      add: jest.fn(),
      doc: jest.fn().mockReturnValue(mockDoc),
      where: jest.fn().mockReturnThis(),
      get: jest.fn(),
    };

    mockDb = {
      collection: jest.fn().mockReturnValue(mockCollection),
    };

    const mockFirebaseService = {
      db: mockDb,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        {
          provide: FirebaseService,
          useValue: mockFirebaseService,
        },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createNotification', () => {
    it('should create a notification initially marked as unread (isRead: false, readAt: null)', async () => {
      mockCollection.add.mockResolvedValueOnce({ id: 'notif-123' });

      const result = await service.createNotification({
        userId: 'operator-1',
        title: 'New Shift Assignment',
        message: 'Assigned to Morning Shift',
        type: 'roster_assignment',
        metadata: { shiftName: 'Morning Shift' },
      });

      expect(mockDb.collection).toHaveBeenCalledWith('notifications');
      expect(mockCollection.add).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'operator-1',
          title: 'New Shift Assignment',
          message: 'Assigned to Morning Shift',
          type: 'roster_assignment',
          isRead: false,
          readAt: null,
        }),
      );
      expect(result.id).toBe('notif-123');
      expect(result.isRead).toBe(false);
      expect(result.readAt).toBeNull();
    });
  });

  describe('getUserNotifications', () => {
    it('should return all notifications for the specified recipient', async () => {
      const sampleDocs = [
        {
          id: 'n1',
          data: () => ({
            userId: 'user-1',
            title: 'Shift 1',
            createdAt: '2026-10-10T10:00:00.000Z',
            isRead: false,
          }),
        },
        {
          id: 'n2',
          data: () => ({
            userId: 'user-1',
            title: 'Shift 2',
            createdAt: '2026-10-11T10:00:00.000Z',
            isRead: true,
          }),
        },
      ];

      mockCollection.get.mockResolvedValueOnce({
        forEach: (callback: any) => sampleDocs.forEach(callback),
      });

      const list = await service.getUserNotifications('user-1');

      expect(mockCollection.where).toHaveBeenCalledWith('userId', '==', 'user-1');
      expect(list).toHaveLength(2);
      // Ensure sorted by createdAt descending
      expect(list[0].id).toBe('n2');
      expect(list[1].id).toBe('n1');
    });
  });

  describe('markAsRead', () => {
    it('should allow the recipient to mark their own notification as read', async () => {
      mockDoc.get.mockResolvedValueOnce({
        exists: true,
        data: () => ({
          userId: 'operator-1',
          title: 'Shift Assignment',
          isRead: false,
          readAt: null,
        }),
      });

      const result = await service.markAsRead('notif-1', 'operator-1');

      expect(mockCollection.doc).toHaveBeenCalledWith('notif-1');
      expect(mockDoc.update).toHaveBeenCalledWith(
        expect.objectContaining({
          isRead: true,
          readAt: expect.any(String),
        }),
      );
      expect(result.isRead).toBe(true);
      expect(result.readAt).toBeDefined();
    });

    it('should prevent another user or administrator from marking someone else notification as read (ForbiddenException)', async () => {
      mockDoc.get.mockResolvedValueOnce({
        exists: true,
        data: () => ({
          userId: 'operator-1',
          title: 'Shift Assignment',
          isRead: false,
        }),
      });

      await expect(
        service.markAsRead('notif-1', 'admin-impersonator-id'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockDoc.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if notification does not exist', async () => {
      mockDoc.get.mockResolvedValueOnce({
        exists: false,
      });

      await expect(
        service.markAsRead('invalid-notif', 'operator-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return existing data if notification is already read without throwing error', async () => {
      mockDoc.get.mockResolvedValueOnce({
        exists: true,
        data: () => ({
          userId: 'operator-1',
          title: 'Shift Assignment',
          isRead: true,
          readAt: '2026-10-10T12:00:00.000Z',
        }),
      });

      const result = await service.markAsRead('notif-1', 'operator-1');
      expect(result.isRead).toBe(true);
      expect(mockDoc.update).not.toHaveBeenCalled();
    });
  });

  describe('Administrator Privacy', () => {
    it('does not send any notification or alert to administrator when marked as read', async () => {
      mockDoc.get.mockResolvedValueOnce({
        exists: true,
        data: () => ({
          userId: 'operator-1',
          title: 'Shift Assignment',
          isRead: false,
        }),
      });

      // Clear any prior calls
      mockCollection.add.mockClear();

      await service.markAsRead('notif-1', 'operator-1');

      // Ensure no new notification/audit was added to any collection
      expect(mockCollection.add).not.toHaveBeenCalled();
    });
  });
});
