import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { NotificationService } from '../notification/notification.service';

export interface ComplianceRecord {
  id?: string;
  parameterName: string; // e.g. pH, COD, BOD, TSS, Oil & Grease
  measuredValue: number;
  permissibleLimit: number;
  unit: string;
  status: 'Compliant' | 'Warning' | 'Violation';
  recordedBy: string;
  timestamp: string;
}

@Injectable()
export class ComplianceService {
  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly notificationService: NotificationService,
  ) {}

  async createRecord(data: Partial<ComplianceRecord>, user: any): Promise<ComplianceRecord> {
    const docRef = this.firebaseService.db.collection('compliance_records').doc();
    const measured = Number(data.measuredValue) || 0;
    const param = (data.parameterName || 'pH').trim();
    
    // Official CEA Sri Lanka Environmental Discharge Limits
    const defaultLimits: Record<string, number> = {
      'pH': 8.5,
      'Chemical Oxygen Demand (COD)': 250,
      'COD': 250,
      'Biochemical Oxygen Demand (BOD)': 30,
      'BOD': 30,
      'Total Suspended Solids (TSS)': 50,
      'TSS': 50,
      'Oil & Grease': 10,
    };

    const limit = Number(data.permissibleLimit) || defaultLimits[param] || 100;
    let status: 'Compliant' | 'Warning' | 'Violation' = 'Compliant';

    // Special validation for pH (must be between 6.0 and 8.5)
    if (param.toLowerCase().includes('ph')) {
      if (measured < 6.0 || measured > 8.5) {
        status = 'Violation';
      } else if (measured < 6.5 || measured > 8.0) {
        status = 'Warning';
      }
    } else {
      if (measured > limit) {
        status = 'Violation';
      } else if (measured > limit * 0.85) {
        status = 'Warning';
      }
    }

    const newRecord: ComplianceRecord = {
      id: docRef.id,
      parameterName: data.parameterName || 'pH',
      measuredValue: measured,
      permissibleLimit: limit,
      unit: data.unit || 'mg/L',
      status,
      recordedBy: user.name || user.email,
      timestamp: new Date().toISOString(),
    };

    await docRef.set(newRecord);

    // Fire email alert to all Admins on violation — non-blocking
    if (status === 'Violation') {
      this.notificationService.sendViolationAlert(newRecord).catch(() => {});
    }

    return newRecord;
  }

  async getRecords(): Promise<ComplianceRecord[]> {
    const snapshot = await this.firebaseService.db.collection('compliance_records').get();
    const records: ComplianceRecord[] = [];
    snapshot.forEach((doc) => records.push(doc.data() as ComplianceRecord));
    return records.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }
}

