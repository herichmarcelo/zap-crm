import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { User } from '../entities/user.entity';
import { Team } from '../entities/team.entity';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Team)
    private teamRepository: Repository<Team>,
    private jwtService: JwtService,
  ) {}

  async onModuleInit() {
    await this.ensureBootstrapAdminFromEnv();
  }

  /**
   * Se o banco não tem nenhum usuário e `BOOTSTRAP_ADMIN_EMAIL` + `BOOTSTRAP_ADMIN_PASSWORD`
   * estão definidos, cria o primeiro administrador (evita tabela vazia e login impossível).
   */
  private async ensureBootstrapAdminFromEnv() {
    try {
      const count = await this.userRepository.count();
      if (count > 0) return;

      const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
      const password = String(process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '');
      const name =
        process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Administrador';

      if (!email || password.length < 4) {
        this.logger.warn(
          'Nenhum usuário na tabela "user". Defina BOOTSTRAP_ADMIN_EMAIL e BOOTSTRAP_ADMIN_PASSWORD no .env e reinicie o backend, ou rode na pasta backend: npm run db:seed-admin, ou POST /auth/register.',
        );
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const user = this.userRepository.create({
        email,
        passwordHash: hashedPassword,
        name,
        role: 'admin',
      });
      await this.userRepository.save(user);
      this.logger.log(
        `Primeiro usuário (admin) criado automaticamente: ${email}. Remova BOOTSTRAP_ADMIN_PASSWORD do .env após validar o login, se preferir.`,
      );
    } catch (e) {
      this.logger.error(`Bootstrap admin: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * Registro público (bootstrap). O primeiro usuário do sistema vira **admin**;
   * os demais entram como **agent** (não podem criar usuários até um admin promover).
   */
  async register(emailRaw: string, pass: string, nameRaw: string) {
    const email = String(emailRaw || '')
      .trim()
      .toLowerCase();
    const name = String(nameRaw || '').trim();
    const hashedPassword = await bcrypt.hash(pass, 10);
    const count = await this.userRepository.count();
    const role: 'admin' | 'agent' = count === 0 ? 'admin' : 'agent';
    const user = this.userRepository.create({
      email,
      passwordHash: hashedPassword,
      name,
      role,
    });
    return this.userRepository.save(user);
  }

  /** Criação pelo painel (somente chamada com guard de admin). */
  async createUserByAdmin(data: {
    email: string;
    password: string;
    name: string;
    role: 'admin' | 'agent';
    phone?: string;
    attendanceNickname?: string;
    teamIds?: number[];
  }) {
    const email = String(data.email || '')
      .trim()
      .toLowerCase();
    const name = String(data.name || '').trim();
    const password = String(data.password || '');
    if (!email) throw new BadRequestException('E-mail obrigatório');
    if (!name) throw new BadRequestException('Nome obrigatório');
    if (password.length < 4) throw new BadRequestException('Senha muito curta (mín. 4 caracteres)');

    const exists = await this.userRepository.findOne({ where: { email } });
    if (exists) throw new BadRequestException('E-mail já cadastrado');

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = this.userRepository.create({
      email,
      passwordHash: hashedPassword,
      name,
      role: data.role === 'admin' ? 'admin' : 'agent',
      phone: String(data.phone || '').trim() || null,
      attendanceNickname: String(data.attendanceNickname || '').trim() || null,
    });
    const saved = await this.userRepository.save(user);
    if (Array.isArray(data.teamIds) && data.teamIds.length > 0) {
      const ids = [...new Set(data.teamIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0))];
      const teams = await this.teamRepository.findBy({ id: In(ids) });
      saved.teams = teams;
      saved.teamId = teams.length ? teams[0].id : null;
      await this.userRepository.save(saved);
    }
    const withTeams = await this.userRepository.findOne({
      where: { id: saved.id },
      relations: ['teams'],
    });
    return this.toPublicUser(withTeams!);
  }

  toPublicUser(u: User) {
    const teams = (u.teams ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      isDefault: Boolean(t.isDefault),
    }));
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      phone: u.phone ?? '',
      attendanceNickname: u.attendanceNickname ?? '',
      signatureEnabled: Boolean(u.signatureEnabled),
      publicProfileId: u.publicProfileId ?? null,
      photoUrl: u.photoUrl ?? null,
      createdAt: u.createdAt ? u.createdAt.toISOString() : null,
      teams,
      /** Primeira equipe (compatibilidade com clientes antigos). */
      team: teams.length ? { id: teams[0].id, name: teams[0].name } : null,
    };
  }

  async login(emailRaw: string, pass: string) {
    const email = String(emailRaw || '')
      .trim()
      .toLowerCase();
    const password = String(pass ?? '');
    const user = await this.userRepository.findOne({
      where: { email },
      // `passwordHash` is marked with `select: false`, so we need to explicitly load it.
      select: [
        'id',
        'email',
        'passwordHash',
        'name',
        'role',
        'phone',
        'attendanceNickname',
        'signatureEnabled',
        'publicProfileId',
        'photoUrl',
        'createdAt',
      ],
    });
    if (user && (await bcrypt.compare(password, user.passwordHash))) {
      if (!user.publicProfileId) {
        user.publicProfileId = randomUUID();
        await this.userRepository.save(user);
      }
      const withTeams = await this.userRepository.findOne({
        where: { id: user.id },
        relations: ['teams'],
      });
      const payload = { email: user.email, sub: user.id, role: user.role };
      return {
        access_token: this.jwtService.sign(payload),
        user: this.toPublicUser(withTeams ?? user),
      };
    }
    throw new UnauthorizedException();
  }

  async getProfile(userId: number) {
    const u = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['teams'],
    });
    if (!u) return null;
    if (!u.publicProfileId) {
      u.publicProfileId = randomUUID();
      await this.userRepository.save(u);
    }
    return this.toPublicUser(u);
  }

  async updateProfile(
    userId: number,
    body: {
      name?: string;
      attendanceNickname?: string;
      signatureEnabled?: boolean;
      phone?: string;
      photoUrl?: string | null;
      /** IDs das equipes (substitui a lista N:N). */
      teamIds?: number[];
    },
  ) {
    const u = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['teams'],
    });
    if (!u) return null;
    if (body.name !== undefined) {
      const n = String(body.name || '').trim();
      if (n) u.name = n;
    }
    if (body.attendanceNickname !== undefined) {
      u.attendanceNickname = String(body.attendanceNickname || '').trim() || null;
    }
    if (body.signatureEnabled !== undefined) {
      u.signatureEnabled = Boolean(body.signatureEnabled);
    }
    if (body.phone !== undefined) {
      u.phone = String(body.phone || '').trim() || null;
    }
    if (body.photoUrl !== undefined) {
      u.photoUrl = body.photoUrl;
    }
    if (body.teamIds !== undefined) {
      const ids = [
        ...new Set(
          (body.teamIds || [])
            .map((n) => Number(n))
            .filter((n) => Number.isFinite(n) && n > 0),
        ),
      ];
      const teams = ids.length ? await this.teamRepository.findBy({ id: In(ids) }) : [];
      u.teams = teams;
      u.teamId = teams.length ? teams[0].id : null;
    }
    await this.userRepository.save(u);
    return this.getProfile(userId);
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const np = String(newPassword || '');
    if (np.length < 4) {
      throw new BadRequestException('A nova senha deve ter pelo menos 4 caracteres');
    }
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'passwordHash'],
    });
    if (!user) throw new UnauthorizedException();
    const ok = await bcrypt.compare(String(currentPassword || ''), user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Senha atual incorreta');
    }
    user.passwordHash = await bcrypt.hash(np, 10);
    await this.userRepository.save(user);
    return { success: true };
  }
}
