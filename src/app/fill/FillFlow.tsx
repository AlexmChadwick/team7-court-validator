import type { ComponentType } from "react";
import type { ScreenKind } from "./flow";
import { FillShell } from "./FillShell";
import { FamilyScreen, SafetyScreen, TopicScreen, TopicsScreen } from "./screens-asking";
import {
  ActsScreen,
  AddressScreen,
  CountyReasonScreen,
  CourtScreen,
  NamesScreen,
  OffenseScreen,
  OtherCasesScreen,
  ReasonsScreen,
  RelationshipScreen,
  SchoolScreen,
} from "./screens-basics";
import { CheckScreen, DownloadScreen, SignScreen } from "./screens-finish";
import { IncidentWhatScreen, IncidentWhenScreen, IncidentWhoScreen, IncidentsScreen, KnowledgeScreen } from "./screens-incidents";

const SCREENS: Record<ScreenKind, ComponentType> = {
  court: CourtScreen,
  "county-reason": CountyReasonScreen,
  names: NamesScreen,
  address: AddressScreen,
  "other-cases": OtherCasesScreen,
  school: SchoolScreen,
  reasons: ReasonsScreen,
  acts: ActsScreen,
  relationship: RelationshipScreen,
  offense: OffenseScreen,
  incidents: IncidentsScreen,
  "incident-when": IncidentWhenScreen,
  "incident-what": IncidentWhatScreen,
  "incident-who": IncidentWhoScreen,
  knowledge: KnowledgeScreen,
  safety: SafetyScreen,
  family: FamilyScreen,
  topics: TopicsScreen,
  topic: TopicScreen,
  sign: SignScreen,
  check: CheckScreen,
  download: DownloadScreen,
};

/** The fill-out flow, at /fill/*. */
export function FillFlow() {
  return <FillShell screens={SCREENS} />;
}
