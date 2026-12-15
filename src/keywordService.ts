/**
 * 이름에 붙는 그림(키워드 스프라이트) 서비스.
 *
 * 원본은 제작자 서버에서 스프라이트를 내려받았지만, 이 사본은 외부 서버에
 * 기대지 않는다. 그림 없이 구슬로만 그리므로 init()은 즉시 끝나고
 * getSprite()는 항상 undefined를 돌려준다. (rouletteRenderer 는 undefined 면
 * 이름 대신 색 구슬을 그린다)
 */
export class KeywordService {
  async init(): Promise<void> {}

  destroy(): void {}

  getSprite(_marbleName: string): CanvasImageSource | undefined {
    return undefined;
  }
}
