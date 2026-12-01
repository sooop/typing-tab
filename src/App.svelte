<script lang="ts">
  // 앱 껍데기: 상단 바 + 화면(연습·결과·분석) + 설정 서랍 + 토스트.
  // 연습 화면은 탭을 오가도 계속 살려 둔다(입력칸의 조합 중인 글자와 진행 중인 판을 잃지 않도록 숨기기만 한다).
  import { onMount, tick } from 'svelte';
  import TopBar from '$lib/components/TopBar.svelte';
  import Toasts from '$lib/ui/Toasts.svelte';
  import Practice from '$lib/views/Practice.svelte';
  import Result from '$lib/views/Result.svelte';
  import Analysis from '$lib/views/Analysis.svelte';
  import SettingsDrawer from '$lib/views/SettingsDrawer.svelte';
  import { nav, closeDrawer, setTab } from '$lib/state/nav.svelte';
  import { practice, startPractice, focusSoon, restart } from '$lib/state/practice.svelte';
  import { initSessions, reloadSessions } from '$lib/store/sessions.svelte';
  import { pwa } from '$lib/pwa.svelte';
  import { toast } from '$lib/ui/toast.svelte';
  import { installViewport } from '$lib/viewport';
  import { PRACTICE_COPY as T } from '$lib/copy/practice';

  onMount(() => {
    const stopViewport = installViewport(document.getElementById('app') as HTMLElement);
    const reload = () => void reloadSessions();
    const onVisible = () => { if (!document.hidden) reload(); };
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', onVisible);
    // 시작: 저장소를 열어 기록을 읽고, 새 판을 시작해 입력칸에 포커스를 준다
    void initSessions();
    focusSoon();
    void startPractice();
    return () => {
      stopViewport();
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  // 오프라인 사용 준비는 처음 한 번만 알린다
  let offlineShown = false;
  $effect(() => {
    if (pwa.offlineReady && !offlineShown) { offlineShown = true; toast(T.offlineReady); }
  });

  // 화면이 바뀔 때 새로 보이는 쪽을 이동 없이 흐리게 띄운다(처음 그릴 때는 재생하지 않는다)
  let firstView = true;
  $effect(() => {
    void [nav.tab, practice.phase];
    if (firstView) { firstView = false; return; }
    void tick().then(() => {
      const el = document.getElementById(nav.tab === 'analysis' ? 'view-analysis' : 'view-practice');
      if (!el) return;
      el.classList.remove('mo-soft-in');
      void el.offsetWidth;
      el.classList.add('mo-soft-in');
    });
  });

  async function onDrawerClose() {
    closeDrawer();
    await tick();
    // 서랍을 연 요소가 사라졌으면 포커스가 body 로 떨어지지 않게 서랍 단추로 돌려준다
    const a = document.activeElement;
    if (!a || a === document.body) document.getElementById('btn-menu')?.focus();
  }
</script>

<div class="shell" inert={nav.drawer}>
  <TopBar />
  <main>
    <div id="view-practice" class="pane" role="tabpanel" aria-labelledby="tab-practice" hidden={nav.tab !== 'practice'}>
      <Practice hidden={practice.phase !== 'practice'} />
      {#if practice.phase === 'result' && practice.result}
        <Result rec={practice.result} onagain={restart} onanalysis={() => setTab('analysis')} />
      {/if}
    </div>
    <div id="view-analysis" class="pane scroll" role="tabpanel" aria-labelledby="tab-analysis" hidden={nav.tab !== 'analysis'}>
      {#if nav.tab === 'analysis'}<Analysis onpractice={() => setTab('practice')} />{/if}
    </div>
  </main>
</div>

<SettingsDrawer open={nav.drawer} onclose={onDrawerClose} />
<Toasts />

<style>
  .shell { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  main { flex: 1; min-height: 0; display: flex; flex-direction: column; position: relative; }
  .pane { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .pane.scroll { padding: 12px var(--safe-r) 12px var(--safe-l); overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
</style>
