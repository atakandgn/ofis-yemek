export const FIELD_WIDTH = 900;
export const FIELD_HEIGHT = 480;
export const FLOOR_Y = 420;
export const GOAL_TOP = 332;
export const PLAYER_RADIUS = 30;
export const BALL_RADIUS = 15;

export interface HeadBallPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  jumpWasPressed: boolean;
  kickCooldown: number;
}

export interface HeadBallState {
  players: [HeadBallPlayerState, HeadBallPlayerState];
  ball: { x: number; y: number; vx: number; vy: number };
  goals: [number, number];
  resetIn: number;
}

export interface HeadBallInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  kick: boolean;
}

export const EMPTY_HEADBALL_INPUT: HeadBallInput = {
  left: false,
  right: false,
  jump: false,
  kick: false,
};

export function createHeadBallState(): HeadBallState {
  return {
    players: [
      { x: 110, y: FLOOR_Y - PLAYER_RADIUS, vx: 0, vy: 0, grounded: true, jumpWasPressed: false, kickCooldown: 0 },
      { x: FIELD_WIDTH - 110, y: FLOOR_Y - PLAYER_RADIUS, vx: 0, vy: 0, grounded: true, jumpWasPressed: false, kickCooldown: 0 },
    ],
    ball: { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS, vx: 0, vy: 0 },
    goals: [0, 0],
    resetIn: 0,
  };
}

export function isValidHeadBallInput(value: unknown): value is HeadBallInput {
  if (!value || typeof value !== "object") return false;
  const input = value as Record<string, unknown>;
  return ["left", "right", "jump", "kick"].every((key) => typeof input[key] === "boolean");
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resetAfterGoal(state: HeadBallState): void {
  const goals = state.goals;
  const initial = createHeadBallState();
  state.players = initial.players;
  state.ball = initial.ball;
  state.goals = goals;
  state.resetIn = 1.1;
}

export function stepHeadBall(
  state: HeadBallState,
  inputs: [HeadBallInput, HeadBallInput],
  deltaSeconds: number,
): number | null {
  const dt = clamp(deltaSeconds, 0, 1 / 20);
  if (dt === 0) return null;

  if (state.resetIn > 0) {
    state.resetIn = Math.max(0, state.resetIn - dt);
    return null;
  }

  for (let index = 0; index < 2; index += 1) {
    const player = state.players[index];
    const input = inputs[index];
    const direction = Number(input.right) - Number(input.left);
    player.vx = direction * 285;
    player.x = clamp(player.x + player.vx * dt, PLAYER_RADIUS, FIELD_WIDTH - PLAYER_RADIUS);
    if (input.jump && !player.jumpWasPressed && player.grounded) {
      player.vy = -510;
      player.grounded = false;
    }
    player.vy += 1450 * dt;
    player.y += player.vy * dt;
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.jumpWasPressed = input.jump;
    if (player.y >= FLOOR_Y - PLAYER_RADIUS) {
      player.y = FLOOR_Y - PLAYER_RADIUS;
      player.vy = 0;
      player.grounded = true;
    }
  }

  const [leftPlayer, rightPlayer] = state.players;
  const { ball } = state;
  for (const [index, player] of state.players.entries()) {
    const dx = ball.x - player.x;
    const dy = ball.y - (player.y - 8);
    const distance = Math.hypot(dx, dy);
    const minDistance = PLAYER_RADIUS + BALL_RADIUS;
    if (distance < minDistance && distance > 0) {
      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = minDistance - distance;
      ball.x += nx * overlap;
      ball.y += ny * overlap;
      ball.vx += nx * 145;
      ball.vy += ny * 145 + player.vy * 0.16;
    }

    const input = inputs[index];
    if (input.kick && player.kickCooldown === 0 && distance < 94) {
      const direction = index === 0 ? 1 : -1;
      ball.vx += direction * 520;
      ball.vy = Math.min(ball.vy, -280);
      player.kickCooldown = 0.42;
    }
  }

  if (leftPlayer.x + PLAYER_RADIUS > rightPlayer.x - PLAYER_RADIUS) {
    const midpoint = (leftPlayer.x + rightPlayer.x) / 2;
    leftPlayer.x = midpoint - PLAYER_RADIUS;
    rightPlayer.x = midpoint + PLAYER_RADIUS;
  }

  ball.vy += 900 * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(0.999, dt * 60);
  ball.vy *= Math.pow(0.999, dt * 60);

  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y > FLOOR_Y - BALL_RADIUS) {
    ball.y = FLOOR_Y - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.7;
    ball.vx *= 0.985;
  }

  if (ball.x < BALL_RADIUS && (ball.y < GOAL_TOP || ball.y > FLOOR_Y - BALL_RADIUS)) {
    ball.x = BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.72;
  } else if (ball.x > FIELD_WIDTH - BALL_RADIUS && (ball.y < GOAL_TOP || ball.y > FLOOR_Y - BALL_RADIUS)) {
    ball.x = FIELD_WIDTH - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }

  if (ball.x < -BALL_RADIUS && ball.y >= GOAL_TOP && ball.y <= FLOOR_Y - BALL_RADIUS) {
    state.goals[1] += 1;
    resetAfterGoal(state);
    return 1;
  }
  if (ball.x > FIELD_WIDTH + BALL_RADIUS && ball.y >= GOAL_TOP && ball.y <= FLOOR_Y - BALL_RADIUS) {
    state.goals[0] += 1;
    resetAfterGoal(state);
    return 0;
  }

  return null;
}