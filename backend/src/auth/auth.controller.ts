import { Controller, Post, Get, Body, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('request-otp')
  @HttpCode(HttpStatus.OK)
  async requestOtp(
    @Body('mobile') mobile: string,
    @Body('preferredChannel') preferredChannel?: 'WHATSAPP' | 'TELEGRAM'
  ) {
    return this.authService.requestOtp(mobile, preferredChannel);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body('mobile') mobile: string,
    @Body('otp') otp: string
  ) {
    return this.authService.verifyOtp(mobile, otp);
  }

  @Post('request-email-otp')
  @HttpCode(HttpStatus.OK)
  async requestEmailOtp(@Body('email') email: string) {
    return this.authService.requestEmailOtp(email);
  }

  @Post('verify-email-otp')
  @HttpCode(HttpStatus.OK)
  async verifyEmailOtp(
    @Body('email') email: string,
    @Body('otp') otp: string
  ) {
    return this.authService.verifyEmailOtp(email, otp);
  }

  @Post('register')
  async register(
    @Body() dto: {
      mobile: string;
      email?: string;
      name: string;
      block: string;
      flatNumber: string;
      flatType: string;
      residentType: 'OWNER' | 'TENANT';
    }
  ) {
    return this.authService.register(dto);
  }

  @Get('owner-suggestion')
  async getOwnerSuggestion(
    @Query('block') block: string,
    @Query('flatNumber') flatNumber: string
  ) {
    return this.authService.getOwnerSuggestion(block, flatNumber);
  }

  @Post('telegram-webhook')
  @HttpCode(HttpStatus.OK)
  async telegramWebhook(@Body() body: any) {
    if (body?.message?.text && body?.message?.chat?.id) {
      const chatId = body.message.chat.id.toString();
      const text = body.message.text.trim();

      if (text.startsWith('/start')) {
        const parts = text.split(' ');
        if (parts.length > 1) {
          const mobile = parts[1].replace(/\D/g, '');
          const success = await this.authService.linkTelegramChat(chatId, mobile);
          return { success };
        }
      }
    }
    return { success: false, message: 'Unhandled payload' };
  }
}
