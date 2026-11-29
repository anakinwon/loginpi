-- 023_sitemap_mon_tkn_use.sql — Claude Code 토큰 사용량·비용(일별·주별·월별) 집계(마스터 지시 2026-11-29 "토큰 사용량과 비용을 정리 … 일별, 주별, 월별 … ccusage 스킬", 선택 "운영에서도 보기")
-- DA-APPROVED: [확인중 : da-governance-expert 사후 리뷰] 신규 1테이블 mon_tkn_use — mon_ 접두 = 모니터링 주제영역(022 mon_tool_snap 선례), 시스템 컬럼 4개 맨 끝, del_yn·del_dtm 논리삭제, service_role 전용, mod_dtm 트리거(022 관례), PK pk_<테이블>·인덱스 x_<테이블>_NN(정본 §5 v2.5).
--   약어 : 행안부 공통표준 PRD(기간)·SE(구분)·BGNG(시작)·DT(일자)·INPT(입력)·OTPT(출력)·TOT(총)·CNT(건수)·AMT(금액)·DTL(상세)·VAL(값)·MSRMT(측정), 확인 필요 TKN(토큰)·CRT(생성)·READ(읽기)·MDL(모델) — da-governance-expert 검토 전까지 [확인중]
--   prd_se_cd = 구분코드(D·W·M 3개 고정·추가 없음 — 공통코드 3종 선택 기준)
-- 선행 : packages/pi-db/sql/000_baseline.sql(fn_grant_svc_only). 적용 : node scripts/db-migrate.mjs --app sitemap --tier dev|stg|prod
-- 설계 :
--  · 한 행 = (PC명, 기간구분, 기간시작일자) 1기간 합계. 원천 = 로컬 업로더 sitemap/sitemap.pi/src/usage/usage-push.mjs 가 ccusage(daily·weekly·monthly --json --breakdown) 결과를 upsert(PK 충돌 = 갱신, 지난 기간도 같은 값으로 다시 써 멱등)
--  · 주별 = 월요일 시작(ccusage --start-of-week monday), 월별 기간시작일자 = 그 달 1일. 날짜 경계 = 업로더 PC 시간대
--  · 비용(use_amt) = ccusage 가 계산한 USD(LiteLLM 공개 단가 기준 추정, 청구서 금액 아님)
--  · 업로드 값 = 기간·건수·금액·모델명만(대화 내용·경로·프로젝트명 미포함). FK 없음. 읽기 = 관리자 API /api/admin/usage → /admin/usage
BEGIN;

CREATE TABLE IF NOT EXISTS mon_tkn_use (
  pc_nm               VARCHAR(100)   NOT NULL,                             -- PC명(업로더 --pc, 기본 호스트명 — 사용자명이 들어 있으면 해시 표기)
  prd_se_cd           CHAR(1)        NOT NULL,                             -- 기간구분코드(D 일별·W 주별·M 월별)
  prd_bgng_dt         DATE           NOT NULL,                             -- 기간시작일자(일별 = 그날, 주별 = 그 주 월요일, 월별 = 1일)
  inpt_tkn_cnt        BIGINT         NOT NULL DEFAULT 0,                   -- 입력토큰건수
  otpt_tkn_cnt        BIGINT         NOT NULL DEFAULT 0,                   -- 출력토큰건수
  cache_crt_tkn_cnt   BIGINT         NOT NULL DEFAULT 0,                   -- 캐시생성토큰건수
  cache_read_tkn_cnt  BIGINT         NOT NULL DEFAULT 0,                   -- 캐시읽기토큰건수
  tot_tkn_cnt         BIGINT         NOT NULL DEFAULT 0,                   -- 총토큰건수
  use_amt             NUMERIC(14, 6) NOT NULL DEFAULT 0,                   -- 사용금액(USD, ccusage 계산)
  mdl_dtl_val         JSONB          NOT NULL DEFAULT '[]'::jsonb,         -- 모델상세값([{ model, inpt, otpt, cache_crt, cache_read, amt }])
  msrmt_dtm           TIMESTAMPTZ    NOT NULL,                             -- 측정일시(이 행을 마지막으로 올린 수집 시각)
  del_yn              CHAR(1)        NOT NULL DEFAULT 'N',                 -- 삭제여부
  del_dtm             TIMESTAMPTZ,                                         -- 삭제일시
  regr_id             TEXT           NOT NULL DEFAULT 'ADMIN',             -- 등록자ID
  reg_dtm             TIMESTAMPTZ    NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- 등록일시
  modr_id             TEXT           NOT NULL DEFAULT 'ADMIN',             -- 변경자ID
  mod_dtm             TIMESTAMPTZ    NOT NULL DEFAULT CURRENT_TIMESTAMP,   -- 변경일시
  CONSTRAINT pk_mon_tkn_use PRIMARY KEY (pc_nm, prd_se_cd, prd_bgng_dt),
  CONSTRAINT mon_tkn_use_del_yn_check CHECK (del_yn IN ('Y', 'N')),
  CONSTRAINT mon_tkn_use_prd_se_cd_check CHECK (prd_se_cd IN ('D', 'W', 'M')),
  CONSTRAINT mon_tkn_use_cnt_check CHECK (inpt_tkn_cnt >= 0 AND otpt_tkn_cnt >= 0 AND cache_crt_tkn_cnt >= 0 AND cache_read_tkn_cnt >= 0 AND tot_tkn_cnt >= 0 AND use_amt >= 0)
);

-- 조회 : 최신 측정 PC 1행 — /api/admin/usage 1단계
CREATE INDEX IF NOT EXISTS x_mon_tkn_use_01
  ON mon_tkn_use (msrmt_dtm DESC) WHERE del_yn = 'N';
-- 조회 : PC·기간구분별 최근 N기간·페이지 — PK (pc_nm, prd_se_cd, prd_bgng_dt) 선두 칼럼 범위 스캔(별도 인덱스 없음)

CREATE OR REPLACE FUNCTION fn_upd_mon_tkn_use_mod_dtm()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.mod_dtm = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_mon_tkn_use_mod_dtm ON mon_tkn_use;
CREATE TRIGGER trg_mon_tkn_use_mod_dtm
  BEFORE UPDATE ON mon_tkn_use
  FOR EACH ROW EXECUTE FUNCTION fn_upd_mon_tkn_use_mod_dtm();

SELECT fn_grant_svc_only('TABLE', 'mon_tkn_use');
SELECT fn_grant_svc_only('FUNCTION', 'fn_upd_mon_tkn_use_mod_dtm()');

COMMENT ON TABLE mon_tkn_use IS 'Claude Code 토큰 사용량·비용 기간 합계 — (PC명, 기간구분, 기간시작일자) 1행, 로컬 업로더 upsert(ccusage), 관리자 /admin/usage 조회';
COMMENT ON INDEX x_mon_tkn_use_01 IS '최신 측정 PC 조회(측정일시 내림차순, 활성 행)';
COMMENT ON COLUMN mon_tkn_use.pc_nm IS 'PC명';
COMMENT ON COLUMN mon_tkn_use.prd_se_cd IS '기간구분코드';
COMMENT ON COLUMN mon_tkn_use.prd_bgng_dt IS '기간시작일자';
COMMENT ON COLUMN mon_tkn_use.inpt_tkn_cnt IS '입력토큰건수';
COMMENT ON COLUMN mon_tkn_use.otpt_tkn_cnt IS '출력토큰건수';
COMMENT ON COLUMN mon_tkn_use.cache_crt_tkn_cnt IS '캐시생성토큰건수';
COMMENT ON COLUMN mon_tkn_use.cache_read_tkn_cnt IS '캐시읽기토큰건수';
COMMENT ON COLUMN mon_tkn_use.tot_tkn_cnt IS '총토큰건수';
COMMENT ON COLUMN mon_tkn_use.use_amt IS '사용금액';
COMMENT ON COLUMN mon_tkn_use.mdl_dtl_val IS '모델상세값';
COMMENT ON COLUMN mon_tkn_use.msrmt_dtm IS '측정일시';
COMMENT ON COLUMN mon_tkn_use.del_yn IS '삭제여부';
COMMENT ON COLUMN mon_tkn_use.del_dtm IS '삭제일시';
COMMENT ON COLUMN mon_tkn_use.regr_id IS '등록자ID';
COMMENT ON COLUMN mon_tkn_use.reg_dtm IS '등록일시';
COMMENT ON COLUMN mon_tkn_use.modr_id IS '변경자ID';
COMMENT ON COLUMN mon_tkn_use.mod_dtm IS '변경일시';

COMMIT;

NOTIFY pgrst, 'reload schema';
