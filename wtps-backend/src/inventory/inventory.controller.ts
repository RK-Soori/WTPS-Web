import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('inventory')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  @Roles('Supervisor', 'Utility Engineer', 'Admin')
  async addItem(@Body() data: any, @CurrentUser() user: any) {
    return this.inventoryService.addItem(data, user);
  }

  @Get()
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getInventory() {
    return this.inventoryService.getInventory();
  }

  @Put(':id')
  @Roles('Supervisor', 'Utility Engineer', 'Admin')
  async updateItem(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.inventoryService.updateItem(id, data, user);
  }

  @Delete(':id')
  @Roles('Admin')
  async deleteItem(@Param('id') id: string) {
    return this.inventoryService.deleteItem(id);
  }

  @Post('transaction')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Admin')
  async recordTransaction(
    @Body() body: { itemId: string; type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT'; quantity: number; reasonOrPo?: string },
    @CurrentUser() user: any,
  ) {
    return this.inventoryService.recordTransaction(body.itemId, body.type, body.quantity, body.reasonOrPo || '', user);
  }

  @Get('transactions')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getTransactions() {
    return this.inventoryService.getTransactions();
  }

  @Get('analytics')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getAnalytics() {
    return this.inventoryService.getAnalytics();
  }
}

