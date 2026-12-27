# cartography.md · 修复 R01–R15
- [x] 以 7396599 和升级后的工作区为起点，重放全部 15 组输入。
## poteto-mode/playbooks/bug-fix.md
- [x] 1. Reproduce it yourself on the matching surface via the driver skill (Non-negotiables), even when a debug or instrumentation protocol says to ask the user to reproduce. Ask the user only with a stated, specific reason the control surface cannot reach the target, and only after driving it as far as it goes. If it won't reproduce directly, synthesize the trigger, tighten conditions, or instrument until it fires.
- [x] 2. Binary-search the cause. Form the candidate hypotheses, then rule them out until one survives. Seed them with a trace of the affected subsystem and the **why** skill for regression history. Each pass, take the split that cuts the most remaining problem space, get runtime evidence, eliminate. When program state is unclear, add instrumentation or logging and read it as the code runs. Don't guess. Drive a long or stubborn hunt with Claude Code's `loop` skill. Confirm the surviving *mechanism* with runtime evidence before step 3's `architect` or an `interrogate` fan-out.
- [x] 3. Plan the fix. If it crosses a function boundary, `architect` first. Delegate implementation to a subagent using your configured bug-fix model (default in poteto-mode's Models section) with a specific scope.
- [x] 4. Verify on the same surface. The original repro now passes. "Inconclusive" or wrong-surface is not a pass. Flag it. Unit tests show branch behavior, not bug absence.
- [x] 5. Stage the commits so the failing repro lands before the fix in git history. See the **tdd** skill for the failing-test-first cadence when the bug has a cheap local test path. Skip it when the test would be expensive, integration-heavy, or unclear.
  - skip: 已先验证失败测试，用户没有授权暂存或提交。
- [x] 6. Run **Opening a PR**.
  - skip: 本次范围限于本地修复与验证，未推送或创建 PR。
## tdd/SKILL.md
- [x] 1. **Understand the bug.** Identify the intended behavior, current behavior, affected path, and smallest observable reproduction.
- [x] 2. **Choose the narrowest executable check.** Prefer the closest unit, component, integration, or regression test already used for that codepath. If no practical test path is obvious, do not create one from scratch just to satisfy the workflow.
- [x] 3. **Write the failing test first.** Add the smallest focused test that would have caught the bug. The test should encode intended behavior, not mirror the current implementation.
- [x] 4. **Run the new test before fixing.** Confirm it fails for the intended reason. Quote the failure content, not the assertion line: an exception, an empty result against a literal, and the predicted mismatch all print red, and only the last one proves the test measures the bug. If it passes or fails for an unrelated reason, correct the test or reproduction before editing the implementation.
- [x] 5. **Fix the bug.** Make the smallest production change that satisfies the intended behavior while preserving nearby contracts.
- [x] 6. **Rerun the regression test.** Confirm the test now passes.
## 审查单
- [x] R01 · 高 · 同名章节的改动会在比较结果中消失
- [x] R02 · 高 · 代码示例中的 HTML 注释起始符会让后续章节消失
- [x] R03 · 高 · 两个未命名的 SLD 规则共用了第二个符号
- [x] R04 · 高 · 跨级别采样在读取高缩放级别前就会停止
- [x] R05 · 中 · 引用块和跨行代码里的字面量被当成真实引用
- [x] R06 · 中 · 标题别名和省略声明的 Unicode 处理不完整
- [x] R07 · 中 · YAML 的引用和文档结束标记检查有漏报和误报
- [x] R08 · 中 · 带尾随换行的引用会被改写为目标值
- [x] R09 · 中 · 不符合 CSS Color 4 的 RGB 语法仍能通过
- [x] R10 · 中 · 非法 UTF-8 字节被替换后校验仍返回成功
- [x] R11 · 中 · 空 TileJSON 被当成有效数据源
- [x] R12 · 中 · 全空瓦片没有留下覆盖缺口
- [x] R13 · 中 · 人口插值被报告成地图缩放级别，且出现两次
- [x] R14 · 中 · 样式推断引入了两个不存在的要素字段
- [x] R15 · 低 · 使用排版子字段后，父 Token 仍被提示未使用
## 核验
- [x] 原始复现与边界用例
- [x] 全仓检查与发布包消费验证
- [x] 独立审查与 GitNexus、Git 范围核对
- [x] 更新原始审查记录、回读验收结果
