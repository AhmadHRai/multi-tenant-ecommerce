import { Global, Module } from '@nestjs/common';
import { OutboxService } from './outbox.service';
import { MockPushProvider, PUSH_PROVIDER } from './push.provider';

@Global()
@Module({
  providers: [
    {
      provide: PUSH_PROVIDER,
      useClass: MockPushProvider,
    },
    OutboxService,
  ],
  exports: [OutboxService, PUSH_PROVIDER],
})
export class OutboxModule {}
