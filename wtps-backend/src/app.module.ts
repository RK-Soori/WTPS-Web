import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FirebaseModule } from './firebase/firebase.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { OperatorLogModule } from './operator-log/operator-log.module';
import { ComplianceModule } from './compliance/compliance.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { InventoryModule } from './inventory/inventory.module';
import { ConsultantLogModule } from './consultant-log/consultant-log.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SeedModule } from './seed/seed.module';
import { RosterModule } from './roster/roster.module';
import { NotificationModule } from './notification/notification.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MailModule } from './mail/mail.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MailModule,
    FirebaseModule,
    AuthModule,
    UsersModule,
    OperatorLogModule,
    ComplianceModule,
    MaintenanceModule,
    InventoryModule,
    ConsultantLogModule,
    DashboardModule,
    SeedModule,
    RosterModule,
    NotificationModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
