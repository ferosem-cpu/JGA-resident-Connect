import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  // WhatsApp Config
  private readonly waToken = process.env.WHATSAPP_TOKEN;
  private readonly waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  // Telegram Config
  private readonly tgBotToken = process.env.TELEGRAM_BOT_TOKEN;

  // FCM Config
  private readonly fcmServerKey = process.env.FCM_SERVER_KEY;

  // Email Config (Resend)
  private readonly resendApiKey = process.env.RESEND_API_KEY;

  /**
   * Sends an email via Resend API (future ready)
   */
  async sendEmail(toEmail: string, subject: string, text: string): Promise<boolean> {
    if (!this.resendApiKey) {
      this.logger.log(`[EMAIL MOCK] To: ${toEmail} | Subject: ${subject} | Body: ${text}`);
      return true;
    }

    try {
      const response = await axios.post(
        'https://api.resend.com/emails',
        {
          from: 'JGA Connect <no-reply@jgaconnect.community>',
          to: toEmail,
          subject: subject,
          text: text,
        },
        {
          headers: {
            Authorization: `Bearer ${this.resendApiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );
      return response.status === 200 || response.status === 201;
    } catch (err: any) {
      this.logger.error(`Failed to send email to ${toEmail}`, err.response?.data || err.message);
      return false;
    }
  }

  async sendWhatsAppMessage(toMobile: string, textOrTemplateName: string, parameters: string[] = []): Promise<boolean> {
    const formattedPhone = this.formatPhoneNumber(toMobile);

    if (!this.waToken || !this.waPhoneId) {
      this.logger.log(`[WHATSAPP MOCK] To: ${formattedPhone} | Content: ${textOrTemplateName} | Params: ${JSON.stringify(parameters)}`);
      return true;
    }

    try {
      const url = `https://graph.facebook.com/v18.0/${this.waPhoneId}/messages`;
      const isTemplate = !textOrTemplateName.includes(' ') && textOrTemplateName.length < 50;

      const data = isTemplate
        ? {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: formattedPhone,
            type: 'template',
            template: {
              name: textOrTemplateName,
              language: { code: 'en_US' },
              components: [
                {
                  type: 'body',
                  parameters: parameters.map(p => ({ type: 'text', text: p })),
                },
              ],
            },
          }
        : {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: formattedPhone,
            type: 'text',
            text: { preview_url: false, body: textOrTemplateName },
          };

      const response = await axios.post(url, data, {
        headers: {
          Authorization: `Bearer ${this.waToken}`,
          'Content-Type': 'application/json',
        },
      });

      this.logger.log(`WhatsApp API response status: ${response.status}`);
      return response.status === 200 || response.status === 201;
    } catch (err: any) {
      this.logger.error(`Failed to send WhatsApp message to ${formattedPhone}`, err.response?.data || err.message);
      return false;
    }
  }

  async sendTelegramMessage(chatId: string, text: string): Promise<boolean> {
    if (!this.tgBotToken) {
      this.logger.log(`[TELEGRAM MOCK] ChatID: ${chatId} | Text: ${text}`);
      return true;
    }

    try {
      const url = `https://api.telegram.org/bot${this.tgBotToken}/sendMessage`;
      const response = await axios.post(url, {
        chat_id: chatId,
        text: text,
        parse_mode: 'HTML',
      });
      return response.status === 200;
    } catch (err: any) {
      this.logger.error(`Failed to send Telegram message to ChatId ${chatId}`, err.response?.data || err.message);
      return false;
    }
  }

  async sendPushNotification(fcmToken: string, title: string, body: string, dataPayload: Record<string, string> = {}): Promise<boolean> {
    if (!fcmToken) return false;

    if (!this.fcmServerKey) {
      this.logger.log(`[PUSH MOCK] Token: ${fcmToken} | Title: ${title} | Body: ${body} | Payload: ${JSON.stringify(dataPayload)}`);
      return true;
    }

    try {
      const url = 'https://fcm.googleapis.com/fcm/send';
      const response = await axios.post(
        url,
        {
          to: fcmToken,
          notification: { title, body, sound: 'default' },
          data: dataPayload,
        },
        {
          headers: {
            Authorization: `key=${this.fcmServerKey}`,
            'Content-Type': 'application/json',
          },
        }
      );
      return response.status === 200 && response.data?.failure === 0;
    } catch (err: any) {
      this.logger.error(`Failed to send FCM push to ${fcmToken}`, err.message);
      return false;
    }
  }

  private formatPhoneNumber(phone: string): string {
    let clean = phone.replace(/\D/g, '');
    if (clean.length === 10) {
      clean = '91' + clean;
    }
    return clean;
  }
}
