// HUD: health, ammo, enemy bar, subtitles, hitmarker, damage vignette.
export class UI {
  private healthFill = document.getElementById('health-fill') as HTMLElement;
  private healthLabel = document.getElementById('health-label') as HTMLElement;
  private ammoCount = document.getElementById('ammo-count') as HTMLElement;
  private reloadHint = document.getElementById('reload-hint') as HTMLElement;
  private enemyWrap = document.getElementById('enemy-wrap') as HTMLElement;
  private enemyFill = document.getElementById('enemy-fill') as HTMLElement;
  private hitEl = document.getElementById('hitmarker') as HTMLElement;
  private vignette = document.getElementById('vignette') as HTMLElement;
  private subEl = document.getElementById('subtitle') as HTMLElement;
  private subSpeaker = document.getElementById('subtitle-speaker') as HTMLElement;
  private subText = document.getElementById('subtitle-text') as HTMLElement;
  private subTimer = 0;

  setHealth(v: number) {
    this.healthFill.style.width = Math.max(0, v) + '%';
    this.healthLabel.textContent = 'HP ' + Math.ceil(v);
    this.healthFill.style.background = v > 35
      ? 'linear-gradient(90deg, #35c96a, #7ee08a)'
      : 'linear-gradient(90deg, #d9452f, #ff7a5c)';
  }

  setAmmo(n: number, reloading: boolean) {
    this.ammoCount.textContent = String(n);
    this.reloadHint.textContent = reloading ? 'RELOADING...' : (n === 0 ? 'PRESS R TO RELOAD' : 'R — RELOAD');
  }

  setEnemyHealth(v: number) {
    this.enemyWrap.style.opacity = v > 0 ? '1' : '0.35';
    this.enemyFill.style.width = Math.max(0, v) + '%';
  }

  hitmarker() {
    this.hitEl.style.opacity = '1';
    window.setTimeout(() => (this.hitEl.style.opacity = '0'), 120);
  }

  damageFlash() {
    this.vignette.style.boxShadow = 'inset 0 0 140px rgba(255,40,20,0.55)';
    window.setTimeout(() => (this.vignette.style.boxShadow = 'inset 0 0 120px rgba(255,40,20,0)'), 260);
  }

  showSubtitle(speaker: string, text: string, cls: string) {
    this.subSpeaker.textContent = speaker + ': ';
    this.subSpeaker.className = 'sp-' + cls;
    this.subText.textContent = '"' + text + '"';
    this.subEl.style.opacity = '1';
    window.clearTimeout(this.subTimer);
    this.subTimer = window.setTimeout(() => (this.subEl.style.opacity = '0'), 2600);
  }
}
