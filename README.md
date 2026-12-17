# Factor Atlas

[Open the research lab](https://mxgao-a.github.io/factor-atlas/) · [研究与部署手册](#研究与部署手册)

An equity research workbench for checking a cross-sectional ranking hypothesis against an equal-weight universe. The public site uses deterministic simulated data **with planted signal**. No live trading, scraped analyst data or realized fund returns. No build, dependencies, telemetry or credentials in the public client.

## Quick start

Use Node 22+ and a static HTTP server.

~~~sh
node --test
node daily.mjs --demo
python3 -m http.server 8000 --directory docs
~~~

Open http://localhost:8000. Import the resulting private/*.json via Research queue, replay a proposal, change costs and export monthly results. The same UTC day, panel digest and mode skip a repeated completed job. Remove the local report deliberately to rerun after a code change. For offline or confidential research serve an audited copy on localhost, not a public page. The site uses localStorage for saved formulas and summaries, never raw input panels. Clearing site data removes the history. The last 75 saves are retained. Exports contain the current monthly path, not a complete audit record.

## 研究与部署手册

在 Synthetic data 菜单下载模板。CSV 为 UTF-8，无引号，最多 30 万行，建议先用单个股票池。每行对应一个持有月和一个永久证券 ID。按时间升序处理，文件顺序不限。每月至少 10 只股票、至少 12 个连续月。所有数值必须有限，不得用 0 填补缺失的收益。完整生产股票池需要在后端分区运行。

~~~text
month,id,size,momentum,quality,value,revision,lowvol,reversal,ret
2024-01,US001,Mid,0.11,0.16,0.058,0.06,-0.22,-0.014,0.035
~~~

- month 为持有月，size 只允许 Large、Mid、Small。六项特征必须在入场前已知。ret 是随后整月的总收益，3.5% 写成 0.035。须含退市最终损益和分红，不能用当期收益生成特征。
- 建议依次使用跳过最近一个月的动量、盈利能力、盈利收益率、同一财年 EPS 修正幅度、负波动率、上月收益的相反数。字段定义由上游负责。示例直接模拟六列，无法证明真实预测力。
- 支持加减与常数乘法，权重按绝对值和归一化。每月对选定截面用样本标准差标准化。按分数从高到低排序，同分按 ID。选前 K%，向上取整，等权。基准为同池全体等权。两者均按漂移后权重计算买卖金额绝对值之和，初始建仓也收费，末期不强平。净增长倍数为 (1−费率×交易比例)×(1+毛收益)。Q5 最高，五组按毛收益月均展示。负值柱按绝对高度显示，以正负号和颜色区分。
- Rank IC 为分数与当月持有收益的 Spearman 相关，使用平均并列秩，跳过无定义月份。ICIR 不年化。Sharpe 按零无风险利率和月收益样本标准差年化。最大回撤仅用月末。换观察期从现金重启。默认值检验为 7.60% CAGR、6.54% 基准、−27.04% 回撤。演示包含人为设定的关系。
- 模型和浏览器共用 docs/engine.mjs。公开网站不会执行任意公式代码。公式只能对已有描述变量做线性组合。研究队列接受 JSON，顶层 candidates 数组，每项含 formula 和 hypothesis，导入后按当前页面设置重算。

## Private daily job

1. Keep the repository public demo separate from the private worker. Set ATLAS_DIR outside the checkout. Inject secrets on a personal machine or private runner only. Never add licensed data to docs/. Confirm machine processing, storage and derived signal rights with your provider.
2. Set PANEL_FILE to a complete, closed-month CSV or PANEL_URL to a trusted HTTPS endpoint returning that schema. PANEL_TOKEN is optional. The runner rejects panels that include the current UTC month or whose last month starts more than 70 days ago. Use an exploratory subset only. Do not supply the final holdout. The program saves immutable-by-content snapshots locally, tests three rule-based candidates, writes a JSON report and runs a 50 bps stress test. Duplicate formulas within a batch are rejected. Keep the report directory private and observe vendor retention rules.
3. Optionally set TIINGO_TOKEN. The job archives the latest [Tiingo EOD snapshot](https://www.tiingo.com/kb/article/the-fastest-method-to-ingest-tiingo-end-of-day-stock-api-data/) before running. This archive is separate from the monthly panel. You must supply historical security mapping, a trading calendar, adjusted returns, delistings and point-in-time characteristics upstream. The price feed cannot supply historical analyst expectations.
4. For AI proposals set ATLAS_AI=1, OPENAI_MODEL and OPENAI_API_KEY in the private environment. Exactly one Responses API request per new job asks for up to three formulas. Only descriptor names, theme, date and constraints enter the prompt. No panel data, results or previous prompts leave the worker for the model. Treat the output as untrusted. Set a provider spending limit. No live credentials were used for release tests.
5. Run **sh nightly.sh** from a private scheduler. Example for a UTC Linux host, with Node on PATH and variables loaded from a protected local file. Create the log directory privately first. The lock avoids concurrent jobs.

~~~cron
17 2 * * * . /opt/atlas/env && /usr/bin/flock -n /opt/atlas/run.lock sh /opt/atlas/factor-atlas/nightly.sh >> /opt/atlas/private/log 2>&1
~~~

Grant the service account read-only feed access. Review nonzero exits and stale dates. The archive may repeat a session on market holidays. Reports must be imported manually. Do not run the worker in a public Actions log. No server or schedule is enabled by deploying Pages.

## Scope and limitations

A browser cannot certify point-in-time lineage from values alone. The engine does not simulate liquidity limits, borrow, taxes, execution impact or daily drawdowns. There is no formal multiple-testing correction, portfolio optimizer, locked holdout or brokerage connection. All output is exploratory. A failed run retains previous results. Validate an independently frozen experiment specification on unseen data before interpreting predictability. The research plan and deck are separate private deliverables.
