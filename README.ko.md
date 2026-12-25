# NoTimeline (한국어 안내)

**대본을 넣으면 MP4가 나온다 — 편집 앱 없이 AI 에이전트가 만드는 세로 숏폼 영상.**

Claude Code, Codex CLI(GPT), Antigravity CLI(Gemini) 중 어떤 AI 에이전트에게든 「○○에 대한 영상 만들어줘」라고 말하면, 에이전트가 사실을 조사하고, 대본을 쓰고, 원하면 목소리를 입히고, 장면마다 HTML + GSAP 모션 그래픽을 짜고, 자막·배경음악·효과음을 넣어 1080×1920 MP4로 렌더하고, 업로드 문안까지 씁니다. 기본값이면 지금 쓰는 AI 에이전트 말고는 결제나 가입이 필요한 서비스가 없습니다.

## 설치 — AI 에이전트에 이걸 붙여 넣으세요

아무 폴더에서 Claude Code(`claude`), Codex(`codex --sandbox danger-full-access`), Antigravity CLI(Gemini, `agy`) 중 하나를 켜고 붙여 넣습니다.

```text
NoTimeline을 설치해 줘: https://github.com/Awesomble/NoTimeline
1. git clone https://github.com/Awesomble/NoTimeline.git 으로 받아.
   git이 없으면: curl -fsSL https://github.com/Awesomble/NoTimeline/archive/refs/heads/main.tar.gz | tar -xz && mv NoTimeline-main NoTimeline
2. NoTimeline 폴더로 들어가서 AGENTS.md를 읽고, .claude/skills/setup/SKILL.md를 단계대로 따라 해.
3. 세팅 질문은 한 번에 물어보고, 내가 답하지 않은 건 기본값으로 해.
4. 없는 건 네가 직접 설치해(bash setup.sh가 Node.js와 ffmpeg를 관리자 권한 없이 설치한다).
5. 마지막에 예제 영상을 렌더하고, MP4 위치와 첫 영상 만드는 방법을 알려 줘.
```

설치가 끝나면 **`NoTimeline` 폴더 안에서** AI를 다시 켜고(스킬을 불러오도록) 「○○에 대한 영상 만들어줘」라고 말하면 됩니다. Windows는 WSL(Ubuntu) 안에서 합니다.

## 시작하기 (단계별)

1. 미리 설치할 것은 없습니다. Node.js나 ffmpeg가 없으면 세팅이 폴더 안 `.tools/`에 받아서 씁니다(관리자 비밀번호 불필요, 받은 파일을 내려받은 사이트의 체크섬과 대조). Windows는 WSL(Ubuntu)에서 씁니다.
2. 이 저장소를 내려받아 폴더에서 AI 에이전트를 실행합니다.
   - **Claude Code**: `claude` → `/setup`, `/video`
   - **Codex CLI(GPT)**: `codex --sandbox danger-full-access` (렌더용 Chrome이 Codex 기본 샌드박스에서 강제 종료됨 — 실측) → `$setup`, `$video`
   - **Antigravity CLI(Gemini)**: `agy` → 폴더를 믿을지 물으면 허용 → `/setup`, `/video`. 예전 Gemini CLI(`gemini`)는 2026-06-18부터 무료·Google AI Pro·Ultra 계정에서 멈췄고, 유료 Gemini API 키나 회사 Gemini Code Assist 라이선스로만 됩니다
3. **「세팅해줘」**라고 말합니다. 에이전트가 네 가지(자막 언어 · 음성 · 음성 언어 · 추가 그림)를 묻습니다. **「기본으로」**라고 하면 더 묻지 않고 전부 무료 기본값으로 설치한 뒤 예제 영상을 렌더해 보여 줍니다.
4. **「○○에 대한 영상 만들어줘」**라고 말합니다.

## 기본값과 선택지

| | 기본값 (무료, 가입 없음) | 선택지 |
|---|---|---|
| 자막 언어 | 영어, 단어 단위·핵심어 강조 | 아무 언어 · 음성과 다른 언어의 번역 자막 · 둘째 줄 자막(예: 한국어 + 영어) |
| 음성 | **없음** — 음악·효과음·단어 단위 화면 글자로 바로 제작, 설치할 것 없음 | **Kokoro-82M**(무료, 내 컴퓨터) · **macOS say**(무료, 혼자 보는 초안용 — 애플 약관) · **ElevenLabs**·**Typecast**(유료, 내 키) |
| 음성 언어 | 자막과 같은 언어 | 음성이 지원하는 언어 (한국어는 ElevenLabs, Typecast) |
| 그림 | 코드로 그린 그래픽 + CC0·퍼블릭 도메인 실사 사진 검색 — 사진은 확대만 하지 않고 사진 속이 움직인다 | **내 사진·MP4 클립** · **ChatGPT·Gemini 앱**에서 만들어 저장한 그림 · **Codex**(ChatGPT 구독 안) · **Gemini·OpenAI API**(한 장마다 과금, 내 키) |
| 리서치 | 페이지 읽기·검색어 자동완성·위키백과 + AI 자체 웹 검색 | **리서치 추가 도구**(Agent Reach): 웹·레딧·유튜브 검색 — `bash setup.sh --research`, 관리자 권한 불필요 |

### 목소리나 그림을 나중에 더하기

기본값으로 먼저 만들어 보고, 아쉬운 것이 생기면 그것 하나만 켭니다. AI에게 말하거나 명령으로 켭니다.

1. **무료** — 내가 찍은 사진(`images.mjs --from`), 내 컴퓨터에서 도는 목소리(`setup.mjs --voice kokoro`, 한국어 목소리는 없습니다).
2. **이미 내는 구독 안** — ChatGPT나 Gemini 앱에서 그림을 만들어 저장한 뒤 건네주거나, Codex가 만들게 합니다(`setup.mjs --images codex`, ChatGPT 무료 요금제는 안 됩니다).
3. **쓴 만큼 과금** — ElevenLabs·Typecast 목소리(글자 수), Gemini·OpenAI 그림(한 장에 약 0.04~0.05달러). 키를 어디서 만드는지는 세팅이 알려 줍니다. 키는 채팅이 아니라 `.env.local` 파일에 직접 붙여 넣습니다.

**ElevenLabs와 Typecast의 무료 요금제 목소리는 돈 버는 영상에 쓸 수 없습니다.** Kokoro는 쓸 수 있습니다. 맥에 들어 있는 목소리(`say`)는 애플 약관이 개인·비상업용으로만 허용하므로 올릴 영상에는 쓰지 않습니다. 올릴 한국어 영상은 음성 없이 화면 글자로 만들거나(무료) 유료 목소리를 씁니다.

무엇을 켜면 무엇이 생기고 얼마가 드는지: [docs/providers.md](docs/providers.md)(영어).

## 안전과 개인정보

- **컴퓨터 밖으로 나가는 것** — 스크립트는 내 영상·사진·프로젝트를 어디에도 올리지 않습니다. 다음은 나갑니다: 검색어(구글·유튜브 자동완성, 위키백과, Openverse, 위키미디어 커먼스) · 조사하는 페이지 주소(읽기 서비스 Jina, 리서치 도구를 더 깔면 Exa) · 유료 서비스를 켰을 때만 대사나 그림 설명과 첨부한 사진(그 서비스로). HyperFrames의 사용 통계는 이 스크립트들이 끕니다(직접 친 `npx hyperframes` 명령은 해당하지 않습니다). AI 에이전트는 별개의 서비스라, 이 폴더에서 읽은 내용을 자기 약관에 따라 처리합니다.
- **키**는 `.env.local` 파일 한 곳에만 둡니다. 채팅에 붙이지 말고, 이 파일이 든 폴더를 통째로 남에게 보내지 마세요. 키가 새어 나갔다면 그 서비스 사이트에서 바로 지우고 새로 만드세요.
- **남이 만든 프로젝트는 프로그램과 같습니다.** 장면과 카드는 만들 때 실행되는 코드입니다. 믿을 수 있는 사람의 것만 쓰거나, AI에게 먼저 살펴보게 하세요.
- **Codex의 전체 권한**(`--sandbox danger-full-access`)은 내 모든 파일에 손댈 수 있게 합니다. 여기서는 렌더 때문에 필요하지만, 다른 일을 할 때는 평소대로 켜세요.

## 들어 있는 것

- 스킬 7개: `/setup`(세팅), `/video`(제작 ①~⑥), `/research`(자료 찾기·읽기, 검색 표현, 지난 소재 중복, 「영상 아이디어 N개」 꼭지 카드), `/review`(유튜브·틱톡·인스타·스레드·X 업로드 문안 + 플랫폼 한도 검사), `/cards`(카드뉴스·캐러셀 4:5 + 유튜브 1:1, 첫 장은 따로 디자인한 포스트, 장마다 렌더·배치·대비 검사, 모든 플랫폼 공통 문안 파일), `/reply`(댓글 답글 — 확정 팩트 안에서), `/ss`(번호 매긴 정지 화면 시트) — 첫 3초 규칙(글자를 지워도 읽히는 0초 포스터, 질문이 아니라 판돈을 던지는 첫마디, 2초 핵심어에 화면·자막·효과음이 함께)과 본문 기준(영상 하나에 컨셉 하나, 답·이유·행동·조건을 갚는 대본, 스스로 움직이는 설명 장치) 포함
- 파이프라인 스크립트(`pipeline/`): 음성 합성·시간 측정·소리 크기를 재서 맞추는 음향 배치·단어 단위 자막·조립·검사·렌더·검수 시트
- CC0 효과음 51개 · CC0 배경음악 10곡 · 글꼴(Inter, Pretendard) · 아이콘(Material Symbols)
- 완성 예제 `examples/hello/` (약 20초, 프레임 5개, 카드 5장)

## 라이선스

**NoTimeline License**([LICENSE](LICENSE)) — 소스 공개형이며 오픈소스는 아닙니다.

- ✅ 상업적 용도를 포함해 자유롭게 사용 · 이 도구로 만든 영상과 프로젝트는 만든 사람의 것
- ✅ 본인(또는 소속 조직) 용도로 수정해서 사용
- ✅ 수정하지 않은 원본을 무료로 공유하거나 이 저장소 링크 공유
- ❌ 수정한 판의 공개·재배포, 도구 자체의 판매, 다른 사람에게 서비스로 제공
- 개선 제안은 GitHub 포크 → 풀 리퀘스트로 받습니다

효과음·음악(CC0)·글꼴(OFL)·아이콘(Apache 2.0)은 각자의 라이선스를 따릅니다([THIRD_PARTY.md](THIRD_PARTY.md)).

자세한 내용은 영어 [README.md](README.md)를 보세요.
