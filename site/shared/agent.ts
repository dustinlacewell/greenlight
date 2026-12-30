/**
 * One agent of the director, opened: what it did and said, in order, and what it was told to do.
 * `GET /api/director/agents` answers an `Agents`, `GET /api/director/agents/ID` an `AgentPage`, `…/ID/steps/STEP` a `{ step: StepWhole }`, `…/steps/STEP/pictures/0` the first picture that came back.
 */
import type { Maker } from './at-work.ts';
import type { Step } from './steps.ts';

/** `ended`: when it last wrote something; missing while it works */
export interface Agent extends Maker { ended?: number }
export interface Agents { agents: Agent[] }

/** `told`: the director wrote it to the agent. `report`: what it handed back at its end */
export type AgentItem =
  | { is: 'step'; step: Step }
  | { is: 'said' | 'told' | 'report'; id: string; at: number; text: string };

export interface AgentPage {
  agent: Agent;
  /** what it was told at its start */
  brief: string;
  /** the id of the model it runs on */
  model?: string;
  /** tokens in its memory at its last answer */
  memory?: number;
  items: AgentItem[];
  /** there is more before the first of them */
  cut: boolean;
}
