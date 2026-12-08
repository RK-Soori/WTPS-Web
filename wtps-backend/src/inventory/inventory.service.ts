import { Injectable, Logger } from '@nestjs/common';
import { FirebaseService } from '../firebase/firebase.service';
import { NotificationService } from '../notification/notification.service';

export interface InventoryItem {
  id?: string;
  itemName: string;
  category: 'Chemical' | 'Spare Part' | 'Consumable' | 'Filter Media';
  chemicalSubCategory?: 'Coagulant' | 'Flocculant' | 'Disinfectant' | 'pH Adjuster' | 'Antiscalant' | 'Activated Carbon' | 'Other';
  quantity: number;
  unit: string; // kg, Liters, m3, Bags, Units, Cylinders
  storageLocation?: string; // e.g., Bulk Tank-01, Chemical Shed B, Day Tank A
  tankCapacityLiters?: number;
  minThreshold: number;
  reorderPoint?: number; // ROP
  avgDailyConsumption?: number; // kg or L per day
  daysOfSupplyRemaining?: number; // calculated dynamically
  concentrationPurity?: string; // e.g. 30% PAC liquid
  batchNumber?: string;
  expiryDate?: string;
  sdsUrl?: string; // Safety Data Sheet PDF URL
  hazardClass?: 'Corrosive' | 'Oxidizer' | 'Toxic' | 'Non-Hazardous';
  requiredPpe?: string[]; // ['Face Shield', 'Acid Gloves', 'Rubber Apron']
  equipmentMappedTo?: string; // e.g., Dosing Pump DP-202
  manufacturerPartNo?: string;
  specificGravity?: number; // Density relative to water (g/cm3), e.g., 1.20 for 30% PAC
  activeChemicalMassKg?: number; // Calculated kg of pure active chemical substance
  storageCompatibilityGroup?: 'Acid (Group 1)' | 'Oxidizer (Group 2)' | 'Base / Alkali (Group 3)' | 'Coagulant (Group 4)' | 'Filter Media (Group 5)' | 'Spare Parts (Group 6)';
  unitCost?: number; // $ or LKR per unit
  supplierName?: string;
  supplierContact?: string;
  leadTimeDays?: number;
  status: 'In Stock' | 'Low Stock' | 'Critical' | 'Expired';
  updatedBy: string;
  lastUpdated: string;
}

export interface InventoryTransaction {
  id?: string;
  itemId: string;
  itemName: string;
  type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT';
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  unit: string;
  reasonOrPo?: string; // PO Number or Work Order ID or Note
  recordedBy: string;
  timestamp: string;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly notificationService: NotificationService,
  ) {}

  private calculateStatus(qty: number, minThreshold: number, reorderPoint?: number, expiryDate?: string): InventoryItem['status'] {
    if (expiryDate && new Date(expiryDate).getTime() < new Date().getTime()) {
      return 'Expired';
    }
    const rop = reorderPoint || minThreshold;
    if (qty === 0) return 'Critical';
    if (qty <= rop) return 'Low Stock';
    return 'In Stock';
  }

  async addItem(data: Partial<InventoryItem>, user: any): Promise<InventoryItem> {
    const docRef = this.firebaseService.db.collection('inventory').doc();
    const qty = Number(data.quantity) || 0;
    const threshold = Number(data.minThreshold) || 10;
    const rop = Number(data.reorderPoint) || (threshold * 1.5);
    const status = this.calculateStatus(qty, threshold, rop, data.expiryDate);

    const newItem: InventoryItem = {
      id: docRef.id,
      itemName: data.itemName || 'PAC Coagulant Liquid 30%',
      category: data.category || 'Chemical',
      chemicalSubCategory: data.chemicalSubCategory || (data.category === 'Chemical' ? 'Coagulant' : undefined),
      quantity: qty,
      unit: data.unit || 'kg',
      storageLocation: data.storageLocation || 'Chemical Shed Tank-01',
      tankCapacityLiters: Number(data.tankCapacityLiters) || 5000,
      minThreshold: threshold,
      reorderPoint: rop,
      avgDailyConsumption: Number(data.avgDailyConsumption) || 25,
      daysOfSupplyRemaining: data.avgDailyConsumption && Number(data.avgDailyConsumption) > 0 ? Number((qty / Number(data.avgDailyConsumption)).toFixed(1)) : 10,
      concentrationPurity: data.concentrationPurity || '',
      batchNumber: data.batchNumber || '',
      expiryDate: data.expiryDate || '',
      sdsUrl: data.sdsUrl || '',
      hazardClass: data.hazardClass || (data.category === 'Chemical' ? 'Corrosive' : 'Non-Hazardous'),
      requiredPpe: Array.isArray(data.requiredPpe) ? data.requiredPpe : ['Face Shield', 'Acid Gloves', 'Rubber Apron'],
      equipmentMappedTo: data.equipmentMappedTo || '',
      manufacturerPartNo: data.manufacturerPartNo || '',
      ...(data.specificGravity !== undefined ? { specificGravity: Number(data.specificGravity) } : {}),
      ...(data.activeChemicalMassKg !== undefined ? { activeChemicalMassKg: Number(data.activeChemicalMassKg) } : {}),
      ...(data.storageCompatibilityGroup ? { storageCompatibilityGroup: data.storageCompatibilityGroup } : {}),
      unitCost: Number(data.unitCost) || 0,
      supplierName: data.supplierName || '',
      supplierContact: data.supplierContact || '',
      leadTimeDays: Number(data.leadTimeDays) || 3,
      status,
      updatedBy: user.name || user.email || 'System',
      lastUpdated: new Date().toISOString(),
    };

    await docRef.set(newItem);

    // Fire email alert to all Admins for Critical or Low Stock — non-blocking
    if (status === 'Critical' || status === 'Low Stock') {
      this.notificationService.sendLowStockAlert(newItem).catch(() => {});
    }

    return newItem;
  }

  async getInventory(): Promise<InventoryItem[]> {
    const snapshot = await this.firebaseService.db.collection('inventory').get();
    const items: InventoryItem[] = [];

    snapshot.forEach((doc) => {
      const data = doc.data() as InventoryItem;

      // Dynamic Days of Supply Calculation
      const dailyCons = Number(data.avgDailyConsumption) || 0;
      const daysLeft = dailyCons > 0 ? Number((data.quantity / dailyCons).toFixed(1)) : undefined;

      items.push({
        ...data,
        daysOfSupplyRemaining: daysLeft,
        status: this.calculateStatus(data.quantity, data.minThreshold, data.reorderPoint, data.expiryDate),
      });
    });

    return items.sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime());
  }

  async updateItem(id: string, data: Partial<InventoryItem>, user: any): Promise<InventoryItem> {
    const docRef = this.firebaseService.db.collection('inventory').doc(id);
    const existing = (await docRef.get()).data() as InventoryItem;

    if (!existing) {
      throw new Error(`Inventory item ${id} not found.`);
    }

    const qty = data.quantity !== undefined ? Number(data.quantity) : existing.quantity;
    const minThreshold = data.minThreshold !== undefined ? Number(data.minThreshold) : existing.minThreshold;
    const reorderPoint = data.reorderPoint !== undefined ? Number(data.reorderPoint) : existing.reorderPoint;
    const expiryDate = data.expiryDate !== undefined ? data.expiryDate : existing.expiryDate;

    const status = this.calculateStatus(qty, minThreshold, reorderPoint, expiryDate);
    const dailyCons = data.avgDailyConsumption !== undefined ? Number(data.avgDailyConsumption) : (existing.avgDailyConsumption || 0);

    const updatedItem: InventoryItem = {
      ...existing,
      ...data,
      id,
      quantity: qty,
      minThreshold,
      reorderPoint,
      avgDailyConsumption: dailyCons,
      daysOfSupplyRemaining: dailyCons > 0 ? Number((qty / dailyCons).toFixed(1)) : undefined,
      status,
      updatedBy: user.name || user.email || 'System',
      lastUpdated: new Date().toISOString(),
    };

    await docRef.set(updatedItem, { merge: true });
    return updatedItem;
  }

  async deleteItem(id: string): Promise<{ success: boolean }> {
    await this.firebaseService.db.collection('inventory').doc(id).delete();

    // Clean up associated transaction history records to prevent orphaned logs
    try {
      const txQuery = await this.firebaseService.db.collection('inventory_transactions').where('itemId', '==', id).get();
      if (!txQuery.empty) {
        const batch = this.firebaseService.db.batch();
        txQuery.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    } catch (err: any) {
      this.logger.warn(`Failed to clean up transaction history for deleted item ${id}: ${err.message}`);
    }

    return { success: true };
  }

  async recordTransaction(
    itemId: string,
    type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT',
    changeQty: number,
    reasonOrPo: string,
    user: any,
  ): Promise<{ item: InventoryItem; transaction: InventoryTransaction }> {
    const itemRef = this.firebaseService.db.collection('inventory').doc(itemId);
    const txRef = this.firebaseService.db.collection('inventory_transactions').doc();

    let updatedItemResult: InventoryItem;
    let transactionResult: InventoryTransaction;

    await this.firebaseService.db.runTransaction(async (transaction) => {
      const doc = await transaction.get(itemRef);
      if (!doc.exists) {
        throw new Error(`Inventory item ${itemId} not found`);
      }

      const existing = doc.data() as InventoryItem;
      const prevQty = Number(existing.quantity) || 0;
      let newQty = prevQty;

      if (type === 'STOCK_IN') {
        newQty = prevQty + Math.abs(changeQty);
      } else if (type === 'STOCK_OUT') {
        if (Math.abs(changeQty) > prevQty) {
          throw new Error(`Cannot decrease stock by ${Math.abs(changeQty)} ${existing.unit}. Current stock is only ${prevQty} ${existing.unit}.`);
        }
        newQty = Math.max(0, prevQty - Math.abs(changeQty));
      } else if (type === 'ADJUSTMENT') {
        newQty = Math.max(0, changeQty);
      }

      const dailyCons = Number(existing.avgDailyConsumption) || 0;
      const daysLeft = dailyCons > 0 ? Number((newQty / dailyCons).toFixed(1)) : undefined;
      const status = this.calculateStatus(newQty, existing.minThreshold, existing.reorderPoint, existing.expiryDate);

      updatedItemResult = {
        ...existing,
        id: itemId,
        quantity: newQty,
        daysOfSupplyRemaining: daysLeft,
        status,
        updatedBy: user?.name || user?.email || 'System',
        lastUpdated: new Date().toISOString(),
      };

      transactionResult = {
        id: txRef.id,
        itemId,
        itemName: existing.itemName,
        type,
        quantity: Math.abs(changeQty),
        previousQuantity: prevQty,
        newQuantity: newQty,
        unit: existing.unit,
        reasonOrPo: reasonOrPo || '',
        recordedBy: user?.name || user?.email || 'System',
        timestamp: new Date().toISOString(),
      };

      transaction.set(itemRef, updatedItemResult, { merge: true });
      transaction.set(txRef, transactionResult);
    });

    return { item: updatedItemResult!, transaction: transactionResult! };
  }

  async getTransactions(): Promise<InventoryTransaction[]> {
    const snapshot = await this.firebaseService.db.collection('inventory_transactions').get();
    const transactions: InventoryTransaction[] = [];
    snapshot.forEach((doc) => transactions.push(doc.data() as InventoryTransaction));
    return transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async getAnalytics() {
    const items = await this.getInventory();
    const totalItems = items.length;
    const lowStockCount = items.filter((i) => i.status === 'Low Stock' || i.status === 'Critical').length;
    const totalValue = items.reduce((acc, i) => acc + (i.quantity * (i.unitCost || 0)), 0);

    // Chemical specific metrics
    const chemicalItems = items.filter((i) => i.category === 'Chemical');
    const criticalChemicals = chemicalItems.filter((i) => i.daysOfSupplyRemaining !== undefined && i.daysOfSupplyRemaining < 7);

    return {
      totalItems,
      lowStockCount,
      totalValue,
      criticalChemicalsCount: criticalChemicals.length,
      criticalChemicals: criticalChemicals.map((i) => ({
        id: i.id,
        itemName: i.itemName,
        daysLeft: i.daysOfSupplyRemaining,
        storageLocation: i.storageLocation,
      })),
    };
  }

  private async seedDefaultWtpInventory(): Promise<InventoryItem[]> {
    const mockItems: Partial<InventoryItem>[] = [
      {
        itemName: 'Poly Aluminium Chloride (PAC) 30%',
        category: 'Chemical',
        chemicalSubCategory: 'Coagulant',
        quantity: 3500,
        unit: 'Liters',
        storageLocation: 'Chemical Shed Bulk Tank-01',
        tankCapacityLiters: 10000,
        minThreshold: 1000,
        reorderPoint: 2000,
        avgDailyConsumption: 250,
        concentrationPurity: '30% Aqueous Solution',
        batchNumber: 'PAC-2026-08A',
        expiryDate: '2027-08-30',
        sdsUrl: 'https://www.sigmaaldrich.com/sds/pac_30.pdf',
        hazardClass: 'Corrosive',
        requiredPpe: ['Face Shield', 'Acid Apron', 'Neoprene Gloves'],
        unitCost: 1.85,
        supplierName: 'PureFlow Chemical Co.',
        supplierContact: '+1-800-555-CHEM',
        leadTimeDays: 4,
      },
      {
        itemName: 'Sodium Hypochlorite 12.5% (Liquid Chlorine)',
        category: 'Chemical',
        chemicalSubCategory: 'Disinfectant',
        quantity: 850,
        unit: 'Liters',
        storageLocation: 'Disinfection Building Tank B',
        tankCapacityLiters: 3000,
        minThreshold: 500,
        reorderPoint: 1000,
        avgDailyConsumption: 180,
        concentrationPurity: '12.5% Active Chlorine',
        batchNumber: 'SH-2026-079B',
        expiryDate: '2026-11-15',
        sdsUrl: 'https://www.sigmaaldrich.com/sds/sodium_hypochlorite.pdf',
        hazardClass: 'Corrosive',
        requiredPpe: ['Full Face Mask', 'Rubber Suit', 'Chemical Gloves'],
        unitCost: 2.10,
        supplierName: 'ChlorTech Supplies',
        supplierContact: 'orders@chlortech.com',
        leadTimeDays: 2,
      },
      {
        itemName: 'Hydrated Lime (Calcium Hydroxide)',
        category: 'Chemical',
        chemicalSubCategory: 'pH Adjuster',
        quantity: 4500,
        unit: 'kg',
        storageLocation: 'Chemical Dry Store Bay 3',
        minThreshold: 1000,
        reorderPoint: 2000,
        avgDailyConsumption: 150,
        concentrationPurity: '95% Pure Dry Powder',
        batchNumber: 'HL-88392',
        expiryDate: '2028-01-01',
        sdsUrl: 'https://www.lime.org/sds/hydrated_lime.pdf',
        hazardClass: 'Toxic',
        requiredPpe: ['Dust Mask N95', 'Goggles', 'Work Gloves'],
        unitCost: 0.65,
        supplierName: 'National Lime Ltd',
        supplierContact: '+1-800-LIME-INC',
        leadTimeDays: 5,
      },
      {
        itemName: 'Silica Sand Filter Media (0.5 - 1.2mm)',
        category: 'Filter Media',
        quantity: 120,
        unit: 'Bags',
        storageLocation: 'Warehouse Filter Storage Racks',
        minThreshold: 30,
        reorderPoint: 50,
        avgDailyConsumption: 0.5,
        unitCost: 15.00,
        supplierName: 'AquaFilter Media Corp',
        supplierContact: 'sales@aquafilter.com',
        leadTimeDays: 7,
      },
      {
        itemName: 'Dosing Pump Diaphragm Service Kit (DP-202)',
        category: 'Spare Part',
        quantity: 4,
        unit: 'Units',
        storageLocation: 'Maintenance Spare Parts Cabinet 4B',
        minThreshold: 2,
        reorderPoint: 3,
        avgDailyConsumption: 0.05,
        equipmentMappedTo: 'Coagulant Dosing Pump DP-202',
        manufacturerPartNo: 'PROMINENT-102938',
        unitCost: 185.00,
        supplierName: 'ProMinent Fluid Controls',
        supplierContact: '+1-888-PRO-MIN',
        leadTimeDays: 10,
      },
    ];

    const seeded: InventoryItem[] = [];
    for (const itemData of mockItems) {
      const item = await this.addItem(itemData, { name: 'System Auto-Seeder' });
      seeded.push(item);
    }
    return seeded;
  }
}
