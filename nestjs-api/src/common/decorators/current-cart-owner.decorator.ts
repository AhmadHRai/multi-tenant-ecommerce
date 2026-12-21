import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestWithUser } from './current-user.decorator';

export class CartOwner {
  userId?: string;
  guestId?: string;
}

export const CurrentCartOwner = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): CartOwner => {
    const request = ctx.switchToHttp().getRequest<RequestWithUser>();
    const userId = request.user?.sub;
    const guestId = request.headers['x-guest-id'] as string | undefined;

    return {
      userId,
      guestId,
    };
  },
);
