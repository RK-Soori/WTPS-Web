import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';

export interface OperatorLog {
  id?: string;
  influentFlowRate: number; // m3/h
  effluentFlowRate: number; // m3/h
  phLevel: number;
  influentCod?: number; // mg/L
  codLevel: number; // Effluent COD mg/L
  bodLevel: number; // mg/L
  tssLevel: number; // mg/L
  codRemovalEfficiency?: number; // %
  remarks?: string;
  proofUrl?: string; // photo proof
  operatorUid: string;
  operatorName: string;
  timestamp: string;
}

@Injectable()
export class OperatorLogService {
  constructor(private readonly firebaseService: FirebaseService) {}

  async submitLog(logData: Partial<OperatorLog>, user: any): Promise<OperatorLog> {
    const docRef = this.firebaseService.db.collection('operator_logs').doc();
    
    // Domain & Scientific Validations
    const phLevel = Number(logData.phLevel) || 7.0;
    if (phLevel < 0 || phLevel > 14) {
      throw new Error('Invalid pH level. pH must be between 0.0 and 14.0.');
    }

    const codLevel = Number(logData.codLevel) || 0; // Effluent COD
    const influentCod = Number(logData.influentCod) || (codLevel * 3.5); // Default 3.5x if not provided
    const bodLevel = Number(logData.bodLevel) || 0;

    if (bodLevel > codLevel) {
      throw new Error('Domain Error: BOD cannot exceed Effluent COD in wastewater treatment.');
    }

    const influentFlowRate = Number(logData.influentFlowRate) || 0;
    const effluentFlowRate = Number(logData.effluentFlowRate) || 0;

    if (effluentFlowRate > influentFlowRate && influentFlowRate > 0) {
      throw new Error('Mass Balance Error: Effluent flow rate cannot exceed Influent flow rate.');
    }

    // Scientific Calculation: COD Removal Efficiency (%)
    const codRemovalEfficiency = influentCod > 0 
      ? Number((((influentCod - codLevel) / influentCod) * 100).toFixed(1))
      : 85.0;

    const newLog: OperatorLog = {
      id: docRef.id,
      influentFlowRate,
      effluentFlowRate,
      phLevel,
      influentCod,
      codLevel,
      bodLevel,
      tssLevel: Number(logData.tssLevel) || 0,
      codRemovalEfficiency,
      remarks: logData.remarks || '',
      proofUrl: logData.proofUrl || '',
      operatorUid: user.uid,
      operatorName: user.name || user.email,
      timestamp: new Date().toISOString(),
    };

    await docRef.set(newLog);
    return newLog;
  }

  async getLogs(): Promise<OperatorLog[]> {
    const snapshot = await this.firebaseService.db.collection('operator_logs').get();
    const logs: OperatorLog[] = [];
    snapshot.forEach((doc) => logs.push(doc.data() as OperatorLog));
    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }
}
