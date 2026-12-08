import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';

interface DayBucket {
  influentSum: number;
  effluentSum: number;
  codSum: number;
  count: number;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

@Injectable()
export class DashboardService {
  constructor(private readonly firebaseService: FirebaseService) {}

  /** Group operator logs by day-of-week (Asia/Colombo) and compute per-day averages */
  private buildWeeklyChart(logs: FirebaseFirestore.QueryDocumentSnapshot[]): object[] {
    const buckets: Record<string, DayBucket> = {};
    DAY_NAMES.forEach((d) => {
      buckets[d] = { influentSum: 0, effluentSum: 0, codSum: 0, count: 0 };
    });

    const weekdayFmt = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      timeZone: 'Asia/Colombo',
    });

    logs.forEach((doc) => {
      const data = doc.data();
      if (!data.timestamp) return;
      const dt = new Date(data.timestamp);
      if (isNaN(dt.getTime())) return;
      const dayName = weekdayFmt.format(dt);
      const bucket = buckets[dayName];
      if (!bucket) return;
      bucket.influentSum += Number(data.influentFlowRate) || 0;
      bucket.effluentSum += Number(data.effluentFlowRate) || 0;
      bucket.codSum += Number(data.codLevel) || 0;
      bucket.count++;
    });

    const displayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return displayOrder.map((day) => {
      const b = buckets[day];
      return {
        day,
        influent: b.count > 0 ? Math.round(b.influentSum / b.count) : 0,
        effluent: b.count > 0 ? Math.round(b.effluentSum / b.count) : 0,
        cod: b.count > 0 ? Math.round((b.codSum / b.count) * 10) / 10 : 0,
      };
    });
  }

  async getDashboardSummary() {
    const [logsSnapshot, complianceSnapshot, inventorySnapshot, maintenanceSnapshot] =
      await Promise.all([
        this.firebaseService.db.collection('operator_logs').get(),
        this.firebaseService.db.collection('compliance_records').get(),
        this.firebaseService.db.collection('inventory').get(),
        this.firebaseService.db.collection('maintenance_logs').get(),
      ]);

    let totalInfluent = 0;
    let totalEffluent = 0;
    let totalCodSum = 0;
    let totalInfluentCodSum = 0;
    let logCount = 0;

    const logDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    logsSnapshot.forEach((doc) => {
      const data = doc.data();
      totalInfluent += Number(data.influentFlowRate) || 0;
      totalEffluent += Number(data.effluentFlowRate) || 0;
      const effluentCod = Number(data.codLevel) || 0;
      const infCod = Number(data.influentCod) || 0;
      totalCodSum += effluentCod;
      totalInfluentCodSum += infCod;
      logCount++;
      logDocs.push(doc);
    });

    let compliantCount = 0;
    let violationCount = 0;
    complianceSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.status === 'Violation') violationCount++;
      else compliantCount++;
    });

    let lowStockCount = 0;
    let dailyChemicalCost = 0;
    inventorySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.status === 'Low Stock' || data.status === 'Critical' || data.status === 'Expired') {
        lowStockCount++;
      }
      const dailyCons = Number(data.avgDailyConsumption ?? data.dailyUsageRate) || 0;
      const unitCost = Number(data.unitCost) || 0;
      if (dailyCons > 0 && unitCost > 0) {
        dailyChemicalCost += dailyCons * unitCost;
      }
    });

    let pendingMaintenance = 0;
    maintenanceSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.status !== 'Completed') pendingMaintenance++;
    });

    const avgEffluentFlowM3h = logCount > 0 ? totalEffluent / logCount : 0;
    const avgInfluentFlowM3h = logCount > 0 ? totalInfluent / logCount : 0;
    const avgEffluentCod = logCount > 0 ? totalCodSum / logCount : 0;
    const avgInfluentCod = logCount > 0 ? totalInfluentCodSum / logCount : 0;

    const codRemovalEfficiencyPct =
      avgInfluentCod > 0
        ? Number((((avgInfluentCod - avgEffluentCod) / avgInfluentCod) * 100).toFixed(1))
        : 0;

    // Daily treated volume = avg hourly effluent flow * 24h; energy ~$0.055/m3 (~0.45 kWh/m3 @ $0.12/kWh)
    const dailyTreatedVolumeM3 = avgEffluentFlowM3h * 24;
    const dailyEnergyCost = dailyTreatedVolumeM3 * 0.055;
    const treatmentCostPerM3 =
      dailyTreatedVolumeM3 > 0
        ? Number(((dailyChemicalCost + dailyEnergyCost) / dailyTreatedVolumeM3).toFixed(3))
        : 0;

    const chartData = this.buildWeeklyChart(logDocs);

    return {
      summary: {
        totalVolumeTreatedM3: Math.round(totalEffluent),
        influentFlowRateM3h: avgInfluentFlowM3h.toFixed(1),
        avgCodMgL: avgEffluentCod.toFixed(1),
        codRemovalEfficiencyPct,
        complianceRatePct:
          complianceSnapshot.size > 0
            ? Math.round((compliantCount / complianceSnapshot.size) * 100)
            : 0,
        activeViolations: violationCount,
        lowStockItems: lowStockCount,
        pendingMaintenance,
        treatmentCostPerM3,
      },
      chartData,
      chartSource: logDocs.length > 0 ? 'real' : 'empty',
    };
  }
}
