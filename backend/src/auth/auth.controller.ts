import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Req,
  Param,
  ParseIntPipe,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() body: any) {
    return this.authService.register(body.email, body.password, body.name);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: any) {
    return this.authService.login(body.email, body.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: { user: { userId: number } }) {
    const profile = await this.authService.getProfile(req.user.userId);
    if (!profile) throw new UnauthorizedException();
    return profile;
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async patchMe(
    @Req() req: { user: { userId: number } },
    @Body()
    body: {
      name?: string;
      attendanceNickname?: string;
      signatureEnabled?: boolean;
      phone?: string;
      teamIds?: number[];
    },
  ) {
    const profile = await this.authService.updateProfile(req.user.userId, body);
    if (!profile) throw new UnauthorizedException();
    return profile;
  }

  /** Criar usuário (Administrador ou Atendente). Apenas administradores logados. */
  /** Perfil de um usuário (próprio ou admin). Inclui equipe vinculada. */
  @Get('users/:id')
  @UseGuards(JwtAuthGuard)
  async getUserById(
    @Req() req: { user: { userId: number; role?: string } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (req.user.userId !== id && req.user.role !== 'admin') {
      throw new ForbiddenException();
    }
    const profile = await this.authService.getProfile(id);
    if (!profile) throw new NotFoundException();
    return profile;
  }

  /** Atualização de colaborador pelo administrador (sem upload de foto nesta rota). */
  @Patch('users/:id')
  @UseGuards(JwtAuthGuard)
  async patchUserById(
    @Req() req: { user: { userId: number; role?: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      name?: string;
      attendanceNickname?: string;
      signatureEnabled?: boolean;
      phone?: string;
      teamIds?: number[];
    },
  ) {
    if (req.user.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem editar outros usuários aqui');
    }
    const profile = await this.authService.updateProfile(id, body);
    if (!profile) throw new NotFoundException();
    return profile;
  }

  @Post('users')
  @UseGuards(JwtAuthGuard)
  async createUser(
    @Req() req: { user: { userId: number; role?: string } },
    @Body()
    body: {
      email: string;
      password: string;
      name: string;
      role?: 'admin' | 'agent';
      phone?: string;
      attendanceNickname?: string;
      teamIds?: number[];
    },
  ) {
    if (req.user.role !== 'admin') {
      throw new ForbiddenException('Apenas administradores podem criar usuários');
    }
    return this.authService.createUserByAdmin({
      email: body.email,
      password: body.password,
      name: body.name,
      role: body.role === 'admin' ? 'admin' : 'agent',
      phone: body.phone,
      attendanceNickname: body.attendanceNickname,
      teamIds: body.teamIds,
    });
  }
}
