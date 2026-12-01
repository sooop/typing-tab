/** 서랍 안 고정 안내 자리(role="status")에 남기는 결과. 새 작업이 시작되면 지운다. */
export interface DrawerStatus {
  text: string;
  error?: boolean;
  /** 결과 아래 덧붙이는 줄(예: 오래된 기록 정리 안내) */
  extra?: string[];
  /** 저장하지 못한 기록이 섞였다(저장소 상태와 별개로 이번 작업 결과) */
  unsaved?: boolean;
}
