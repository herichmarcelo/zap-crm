import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';

const uploadDir = join(process.cwd(), 'uploads', 'profile-photos');
if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

function tryUnlinkPublicUrl(url: string | null | undefined) {
  if (!url || typeof url !== 'string') return;
  if (!url.startsWith('/uploads/')) return;
  const rel = url.replace(/^\//, '');
  const p = join(process.cwd(), rel);
  try {
    unlinkSync(p);
  } catch {
    /* ignore */
  }
}

type JwtUser = { userId: number; email: string; role: string };
type AuthedRequest = Request & { user: JwtUser };

function parseTeamIdsFromBody(body: Record<string, string | boolean | undefined>): number[] | undefined {
  const raw = body.teamIds as string | undefined;
  if (raw === undefined || raw === null || raw === '') return undefined;
  try {
    const arr = JSON.parse(String(raw)) as unknown;
    if (!Array.isArray(arr)) return undefined;
    return arr
      .map((x) => Number(x))
      .filter((n) => Number.isFinite(n) && n > 0);
  } catch {
    return undefined;
  }
}

@Controller()
export class ProfileController {
  constructor(private readonly authService: AuthService) {}

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req: AuthedRequest) {
    const p = await this.authService.getProfile(req.user.userId);
    if (!p) throw new UnauthorizedException();
    return p;
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: diskStorage({
        destination: uploadDir,
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase() || '.jpg';
          const safe = ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext) ? ext : '.jpg';
          cb(null, `${randomUUID()}${safe}`);
        },
      }),
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.mimetype)) {
          cb(new BadRequestException('Envie uma imagem (JPEG, PNG, GIF ou WebP)'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async patchProfile(
    @Req() req: AuthedRequest,
    @UploadedFile() file: { filename: string } | undefined,
    @Body() body: Record<string, string | boolean | undefined>,
  ) {
    const userId = req.user.userId;
    const current = await this.authService.getProfile(userId);
    if (!current) throw new UnauthorizedException();

    const removePhoto =
      body.removePhoto === true ||
      body.removePhoto === 'true' ||
      body.removePhoto === '1';

    let photoUrl: string | null | undefined = undefined;
    if (file?.filename) {
      tryUnlinkPublicUrl(current.photoUrl as string | null);
      photoUrl = `/uploads/profile-photos/${file.filename}`;
    } else if (removePhoto) {
      tryUnlinkPublicUrl(current.photoUrl as string | null);
      photoUrl = null;
    }

    const patch: {
      name?: string;
      phone?: string;
      attendanceNickname?: string;
      signatureEnabled?: boolean;
      photoUrl?: string | null;
      teamIds?: number[];
    } = {};
    if (typeof body.name === 'string') patch.name = body.name;
    if (typeof body.phone === 'string') patch.phone = body.phone;
    if (typeof body.attendanceNickname === 'string') patch.attendanceNickname = body.attendanceNickname;
    if (body.signatureEnabled !== undefined) {
      patch.signatureEnabled =
        body.signatureEnabled === true ||
        body.signatureEnabled === 'true' ||
        body.signatureEnabled === '1';
    }
    if (photoUrl !== undefined) patch.photoUrl = photoUrl;
    const parsedTeams = parseTeamIdsFromBody(body);
    if (parsedTeams !== undefined) patch.teamIds = parsedTeams;

    const updated = await this.authService.updateProfile(userId, patch);
    if (!updated) throw new UnauthorizedException();
    return updated;
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @Req() req: AuthedRequest,
    @Body() body: { currentPassword?: string; newPassword?: string },
  ) {
    return this.authService.changePassword(
      req.user.userId,
      String(body?.currentPassword ?? ''),
      String(body?.newPassword ?? ''),
    );
  }
}
