# AI 레이더 📡

AI 관련 최신 소식을 한곳에 모아 보는 개인 대시보드입니다.
공식 블로그, 뉴스, 논문, 오픈소스, 한국어 소스 12곳을 **6시간마다 자동으로 수집**합니다.

## 특징

- **4칸 대시보드**: 뉴스·블로그 / 논문 / 오픈소스 / 한국어 (모바일에서는 탭)
- **검색**: 모든 칸을 한 번에 필터링 (`/` 키)
- **읽음 표시 · 북마크**: 로그인 없이 브라우저에 저장
- **다크 / 라이트 모드**
- **서버·DB 없음**: GitHub Actions가 수집해서 JSON 파일로 저장하고, 정적 사이트로 배포

## 구조

```
GitHub Actions (6시간마다)
  ├─ collect: npm run collect ─→ data/items.json 갱신 ─→ 바뀐 게 있으면 커밋
  └─ deploy:  npm run build (정적 export) ─→ GitHub Pages 배포
```

🔗 **https://jeasp.github.io/ai-radar/**

| 경로 | 역할 |
|---|---|
| `src/config/sources.ts` | 수집할 소스 목록 (여기만 고치면 소스 추가/삭제) |
| `scripts/collect.ts` | 수집기: RSS / JSON API / HTML에서 글을 모아 정리 |
| `src/lib/types.ts` | 수집기와 화면이 공유하는 데이터 형식 |
| `data/items.json` | 최근 30일치 수집 결과 |
| `src/components/` | 대시보드 화면 |
| `.github/workflows/collect.yml` | 자동 수집 + 배포 스케줄 |

## 소스

| 분류 | 소스 |
|---|---|
| 뉴스·블로그 | OpenAI, Anthropic, Google DeepMind, Meta AI, Hugging Face Blog, TechCrunch AI, The Verge AI |
| 논문 | Hugging Face Daily Papers |
| 오픈소스 | GitHub Trending (AI 관련만), Hugging Face 인기 모델 |
| 한국어 | GeekNews (AI 관련만), AI타임스 |

## 로컬 실행

```bash
npm install
npm run collect   # 최신 소식 수집 → data/items.json
npm run dev       # http://localhost:3000
```

## 기술

Next.js 16 · React 19 · Tailwind CSS 4 · TypeScript · Cheerio · GitHub Actions · GitHub Pages

## 로드맵

- [ ] Claude API로 글마다 한국어 요약
- [ ] 소스별 필터, 중요도 표시
- [ ] 데일리 브리핑
