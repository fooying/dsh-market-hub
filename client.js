/**
 * Plugin install dock, browser half.
 *
 * DSH's own install surface is a modal dialog: while it is open the workspace
 * behind it cannot be used. This plugin adds a second, non-blocking surface for
 * the same Host install API — a floating dock in `shell.overlay` that keeps the
 * spec, the live pnpm output, and the outcome visible while the person keeps
 * working in a Session. It reaches the dock from two additive seats:
 * `plugins.add.actions` on the Plugins page and `sidebar.footer.action` at the
 * sidebar foot. A run started from the built-in dialog is followed too, because
 * the Host announces every installation with a request id.
 *
 * Plain browser module: React and React DOM come from the shell's module table.
 * No Harness Client package is required, so the dock keeps its own controls and
 * its own theme-token stylesheet.
 */

window.__ModuleLoader__.load({
  id: 'dsh-market-hub',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useId, useRef, useState, useSyncExternalStore } = React

    /** Dictionary namespace owned by this plugin. */
    const NS = 'marketHub'
    const STORAGE_KEY = 'dsh.market-hub'
    /** Character budget for the streamed install output the dock keeps. */
    const LOG_CHARS = 120000
    const BUSY_PHASES = ['starting', 'running', 'cancelling', 'applying']

    const zh = {
      dockTitle: '插件安装浮窗',
      launcher: '安装浮窗',
      menuTitle: '浮窗安装插件…',
      menuDescription: '在右下角浮窗里安装，进度不挡工作区，可以继续看会话',
      specLabel: '安装源',
      specPlaceholder: '包名、Git 地址或本地目录，例如 @scope/name',
      enableAfter: '安装后立即启用',
      install: '安装',
      retry: '重试',
      cancel: '取消安装',
      minimize: '最小化',
      close: '关闭',
      restore: '展开浮窗',
      specEmpty: '请输入要安装的包名、Git 地址或本地目录。',
      phaseIdle: '就绪',
      phaseStarting: '正在准备…',
      phaseRunning: '正在安装…',
      phaseRunningAt: '正在安装（第 {index}/{total} 个源）',
      phaseCancelling: '正在停止并还原文件…',
      phaseApplying: '正在应用配置…',
      phaseDone: '安装完成',
      phaseFailed: '安装失败',
      phaseUnknown: '状态未知',
      phaseCancelled: '已取消，文件已还原',
      pillRunning: '正在安装…',
      pillDone: '安装完成',
      pillFailed: '安装失败',
      installedAs: '已安装 {name}{version}',
      installedFallbackName: '插件',
      noChangeHint: '没有新的安装变化：这个插件可能已经装过了。',
      restartHint: '已写入配置，重启 DSH 后生效。',
      externalDoneHint: '这条进度来自内置安装弹窗的安装。',
      trackingHint: '正在跟踪内置安装弹窗发起的安装，这里会同步显示进度。',
      logLabel: '安装日志',
      failedNoDetail: 'Host 没有返回更多细节，可以重试或查看下方输出。',
      cancelledHint: '安装已停止，profile 文件已还原。',
      unknownHint: '没有收到最终结果：安装可能已经完成，请到「插件」页确认后再重试。',
      pendingBuilds: '这些包的安装脚本没有执行：{list}',
      approveCaution: '允许后 pnpm 会为此 profile 长期放行这些安装脚本。',
      approveBuilds: '允许脚本并重试',
      hint: '关闭浮窗不会中断安装；切回会话后浮窗仍浮在最上层。',
      subjectLine: '安装目标：{name}{version}',
      tabTitle: '聚合发现',
      marketIntro: '把下面所有已配置的插件源汇总去重，同一个包只列一次；点「浮窗安装」直接在右下角浮窗里安装，不挡工作区。',
      marketSearchPlaceholder: '搜索插件名称、作者或关键词',
      marketRefresh: '刷新',
      marketLoadingShort: '读取中…',
      marketLoading: '正在读取插件源…',
      marketReadingMore: '还有 {count} 个源在读，先显示已经回来的结果。',
      marketSourcesTitle: '来源',
      marketSourceCount: '{count} 源收录',
      marketFailure: '读取插件源失败：{reason}',
      marketUnavailable: '当前 profile 没有提供插件市场服务（pluginMarket），读不到插件源；浮窗本身仍可用。',
      marketOpenDetail: '查看详情',
      marketBack: '← 返回列表',
      marketBy: '作者 {author}',
      marketVersions: '可选版本',
      marketInstallVersion: '安装此版本',
      marketMoreVersions: '另有 {count} 个版本未列出。',
      marketAbout: '详细介绍',
      marketDetailLoading: '正在读取详情文档…',
      marketDetailFailed: '无法读取详细介绍',
      marketDetailTooLarge: '详细介绍或它所在的仓库超过大小限制，未加载',
      marketDetailNetwork: '无法连接到详细介绍的来源',
      marketDetailDenied: '无法访问详细介绍所在的仓库，请检查 Git 凭据',
      marketDetailGitUnavailable: '详细介绍所在的仓库需要用 Git 读取，但无法运行 Git。请安装 Git 后重试',
      marketDetailInvalid: '插件声明的详细介绍文件无效',
      marketSourceSection: '来源',
      marketRetry: '重试',
      marketFactAuthor: '作者',
      marketFactHomepage: '主页',
      marketFactSourceCode: '源代码',
      marketFactPackage: '软件包',
      marketFactRegistry: '注册表',
      marketFactRepository: '仓库',
      marketFactCommit: '提交',
      marketFactDirectory: '目录',
      marketFactPublished: '发布时间',
      marketFactCategory: '分类',
      marketFactLabels: '标签',
      marketFactIndex: '插件索引',
      marketVersionRecommended: '推荐',
      marketVersionPrerelease: '预发布',
      marketVersionIncompatible: '不兼容',
      marketVersionInstalled: '当前已安装',
      marketDetailNone: '这个插件没有提供详情文档。',
      marketHomepage: '主页',
      marketRepository: '仓库',
      marketSortLabel: '排序',
      marketSortRelevance: '最佳匹配',
      marketSortIndex: '默认顺序',
      marketSortPublished: '发布时间',
      marketSortAscending: '升序',
      marketSortDescending: '降序',
      marketAllCategories: '全部分类',
      marketCategoriesMore: '+{count} 个分类',
      marketCategoriesLess: '收起分类',
      dockInstalled: '已安装',
      marketCategorySkipped: '有 {count} 个源没有这个分类，已跳过。',
      marketSourceSkipped: '该源没有当前分类',
      marketSourceTimeout: '这个源 20 秒没有响应',
      marketStale: '显示的是本地缓存，正在后台更新…',
      marketAllSourcesFailed: '所有插件源都读取失败，检查网络或到「发现」页确认索引地址。',
      marketNoSources: '还没有配置插件源。切到「发现」标签页添加索引地址后回来。',
      marketNoResults: '没有匹配的插件。',
      marketTruncated: '每个源只取前 {limit} 个匹配结果，输入关键词可以缩小范围。',
      marketInstall: '浮窗安装',
      marketInstalling: '安装中',
      marketInstallingShort: '安装中…',
      marketInstalled: '已安装',
      marketUpdate: '有新版本',
      marketUpdateTo: '可更新到 v{version}',
      marketInstalledHint: '打开插件详情',
      marketNoVersion: '这个源没有给出可安装的版本',
      marketNoVersionShort: '无可用版本',
      marketWaiting: '等当前安装结束再试',
      marketProvided: '随 DSH 提供',
      marketIncompatible: '当前 DSH 版本不兼容',
      marketOpen: '查看',
    }

    const en = {
      dockTitle: 'Plugin install dock',
      launcher: 'Install dock',
      menuTitle: 'Install in floating window…',
      menuDescription: 'Install from a corner dock so the workspace stays usable while it runs',
      specLabel: 'Install source',
      specPlaceholder: 'Package name, Git URL, or local folder, such as @scope/name',
      enableAfter: 'Enable right after install',
      install: 'Install',
      retry: 'Retry',
      cancel: 'Cancel install',
      minimize: 'Minimize',
      close: 'Close',
      restore: 'Expand dock',
      specEmpty: 'Enter a package name, Git URL, or local folder to install.',
      phaseIdle: 'Ready',
      phaseStarting: 'Preparing…',
      phaseRunning: 'Installing…',
      phaseRunningAt: 'Installing (source {index}/{total})',
      phaseCancelling: 'Stopping and restoring files…',
      phaseApplying: 'Applying configuration…',
      phaseDone: 'Installed',
      phaseFailed: 'Install failed',
      phaseUnknown: 'Outcome unknown',
      phaseCancelled: 'Cancelled; files restored',
      pillRunning: 'Installing…',
      pillDone: 'Installed',
      pillFailed: 'Install failed',
      installedAs: 'Installed {name}{version}',
      installedFallbackName: 'the plugin',
      noChangeHint: 'No new install was recorded; this plugin may already be installed.',
      restartHint: 'Saved; it takes effect after DSH restarts.',
      externalDoneHint: 'This run was started from the built-in install dialog.',
      trackingHint: 'Following an install started in the built-in dialog.',
      logLabel: 'Install log',
      failedNoDetail: 'The Host returned no further detail. Retry, or read the output below.',
      cancelledHint: 'The install stopped and the profile files were restored.',
      unknownHint: 'No final result arrived. Check the Plugins page before retrying.',
      pendingBuilds: 'Install scripts of these packages did not run: {list}',
      approveCaution: 'Allowing them lets pnpm run these install scripts for this profile from now on.',
      approveBuilds: 'Allow scripts and retry',
      hint: 'Closing the dock does not stop the install, and it stays on top while you work.',
      subjectLine: 'Installing {name}{version}',
      tabTitle: 'All sources',
      marketIntro: 'Every configured plugin index merged and deduplicated, one row per package. Installing goes through the corner dock, so the workspace stays usable.',
      marketSearchPlaceholder: 'Search plugin name, author, or keyword',
      marketRefresh: 'Refresh',
      marketLoadingShort: 'Reading…',
      marketLoading: 'Reading plugin indexes…',
      marketReadingMore: '{count} source(s) still reading; the results that arrived are shown first.',
      marketSourcesTitle: 'Sources',
      marketSourceCount: 'Listed by {count} sources',
      marketFailure: 'Could not read the plugin indexes: {reason}',
      marketUnavailable: 'This profile provides no plugin-market service (pluginMarket), so the indexes cannot be read; the dock itself still works.',
      marketOpenDetail: 'Open details',
      marketBack: '← Back to list',
      marketBy: 'by {author}',
      marketVersions: 'Versions',
      marketInstallVersion: 'Install this version',
      marketMoreVersions: '{count} more versions are not listed.',
      marketAbout: 'Details',
      marketDetailLoading: 'Reading the detail document…',
      marketDetailFailed: 'Could not read the detail document',
      marketDetailTooLarge: 'The detail document or its repository exceeded the size limit and was not loaded',
      marketDetailNetwork: 'Could not reach the source of the detail document',
      marketDetailDenied: 'Could not access the repository; check your Git credentials',
      marketDetailGitUnavailable: 'Reading this repository needs Git, which cannot run. Install Git and retry',
      marketDetailInvalid: 'The detail file this plugin declares is invalid',
      marketSourceSection: 'Source',
      marketRetry: 'Retry',
      marketFactAuthor: 'Author',
      marketFactHomepage: 'Homepage',
      marketFactSourceCode: 'Source code',
      marketFactPackage: 'Package',
      marketFactRegistry: 'Registry',
      marketFactRepository: 'Repository',
      marketFactCommit: 'Commit',
      marketFactDirectory: 'Directory',
      marketFactPublished: 'Published',
      marketFactCategory: 'Category',
      marketFactLabels: 'Labels',
      marketFactIndex: 'Plugin index',
      marketVersionRecommended: 'Recommended',
      marketVersionPrerelease: 'Prerelease',
      marketVersionIncompatible: 'Incompatible',
      marketVersionInstalled: 'Installed',
      marketDetailNone: 'This plugin provides no detail document.',
      marketHomepage: 'Homepage',
      marketRepository: 'Repository',
      marketSortLabel: 'Sort',
      marketSortRelevance: 'Best match',
      marketSortIndex: 'Index order',
      marketSortPublished: 'Publish date',
      marketSortAscending: 'Ascending',
      marketSortDescending: 'Descending',
      marketAllCategories: 'All categories',
      marketCategoriesMore: '+{count} more',
      marketCategoriesLess: 'Show fewer',
      dockInstalled: 'Installed',
      marketCategorySkipped: '{count} source(s) do not declare this category and were skipped.',
      marketSourceSkipped: 'This source has no such category',
      marketSourceTimeout: 'This source did not answer within 20s',
      marketStale: 'Showing the local cache while it refreshes…',
      marketAllSourcesFailed: 'Every plugin index failed to load. Check the network, or review the index URLs on the Discover tab.',
      marketNoSources: 'No plugin index is configured yet. Add an index URL on the Discover tab, then come back.',
      marketNoResults: 'No plugin matches.',
      marketTruncated: 'The first {limit} matches of each source are shown; type a keyword to narrow it down.',
      marketInstall: 'Install in dock',
      marketInstalling: 'Installing',
      marketInstallingShort: 'Installing…',
      marketInstalled: 'Installed',
      marketUpdate: 'Update available',
      marketUpdateTo: 'Update to v{version}',
      marketInstalledHint: 'Open the plugin details',
      marketNoVersion: 'The index lists no installable version',
      marketNoVersionShort: 'No version',
      marketWaiting: 'Wait for the running install to finish',
      marketProvided: 'Ships with DSH',
      marketIncompatible: 'Not compatible with this DSH version',
      marketOpen: 'Open',
    }

    const DICT = { zh: zh, en: en }

    /** Resolve copy through the slot's locale seat, falling back to the bundled English text. */
    function text(t, key, params) {
      let template
      if (typeof t === 'function') {
        try {
          const value = t(key, params)
          if (typeof value === 'string' && value !== key) return value
        } catch (error) {
          // Fall through to the bundled dictionary.
        }
      }
      template = DICT.en[key] === undefined ? key : DICT.en[key]
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, function (match, name) {
        return name in params ? String(params[name]) : match
      })
    }

    function messageOf(error) {
      if (error === undefined || error === null) return ''
      if (typeof error === 'string') return error
      if (typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    function newRequestId() {
      try {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
      } catch (error) {
        // A non-secure context falls back to a timestamp identity.
      }
      return 'pid-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
    }

    /**
     * The dock's own browser storage: its position, the last install source, and
     * the "enable after install" switch. UI state only — no credentials, tokens,
     * session content, or personal data.
     */
    function readStored() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' ? parsed : {}
      } catch (error) {
        return {}
      }
    }

    function writeStored(patch) {
      try {
        const next = Object.assign({}, readStored(), patch)
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        // A full or blocked storage keeps the dock working for this page only.
      }
    }

    /**
     * The dock's state and its Host conversation, independent of any mounted
     * surface: closing the dock or collapsing the seat never abandons a run.
     */
    function createDock(ctx) {
      const stored = readStored()
      const listeners = new Set()
      /** Runs the dock already settled, so a late phase announcement cannot reopen one. */
      const settledRequests = []
      let disposed = false
      let ownedRequestId = null
      let followedRequestId = null
      let state = {
        open: false,
        minimized: false,
        spec: typeof stored.spec === 'string' ? stored.spec : '',
        enable: stored.enable !== false,
        position: stored.position !== null && typeof stored.position === 'object' ? stored.position : null,
        phase: 'idle',
        requestId: null,
        attempt: null,
        log: '',
        failure: null,
        done: null,
        tracking: false,
        subject: null,
        sourceRegistry: null,
      }

      const emit = function () {
        const snapshot = Array.from(listeners)
        for (let index = 0; index < snapshot.length; index += 1) {
          try {
            snapshot[index]()
          } catch (error) {
            console.error('install dock: listener failed', error)
          }
        }
      }

      const update = function (patch) {
        if (disposed) return
        state = Object.assign({}, state, patch)
        emit()
      }

      const isBusy = function () {
        return BUSY_PHASES.indexOf(state.phase) >= 0
      }

      const rememberSettled = function (requestId) {
        if (typeof requestId !== 'string' || requestId === '') return
        if (settledRequests.indexOf(requestId) >= 0) return
        settledRequests.push(requestId)
        if (settledRequests.length > 40) settledRequests.shift()
      }

      /** Phase copy keyed for the active locale; the calling surface owns the translate seat. */
      const summarize = function () {
        const attempt = state.attempt
        if (state.phase === 'starting') return { tone: 'busy', key: 'phaseStarting', params: undefined }
        if (state.phase === 'running') {
          return {
            tone: 'busy',
            key: attempt && attempt.total ? 'phaseRunningAt' : 'phaseRunning',
            params: attempt && attempt.total ? { index: attempt.index, total: attempt.total } : undefined,
          }
        }
        if (state.phase === 'cancelling') return { tone: 'busy', key: 'phaseCancelling', params: undefined }
        if (state.phase === 'applying') return { tone: 'busy', key: 'phaseApplying', params: undefined }
        if (state.phase === 'done') return { tone: 'done', key: 'phaseDone', params: undefined }
        if (state.phase === 'failed') return { tone: 'error', key: 'phaseFailed', params: undefined }
        if (state.phase === 'cancelled') return { tone: 'warn', key: 'phaseCancelled', params: undefined }
        if (state.phase === 'unknown') return { tone: 'warn', key: 'phaseUnknown', params: undefined }
        return { tone: 'idle', key: 'phaseIdle', params: undefined }
      }

      const settle = function (change, origin, requestId) {
        if (disposed) return
        rememberSettled(requestId)
        const result = change !== null && typeof change === 'object' ? change : {}
        const application = result.application
        const failed = application === 'failed'
        const cancelled = application === 'cancelled'
        ownedRequestId = null
        followedRequestId = null
        const error = result.error
        const detail = error === undefined || error === null
          ? ''
          : (typeof error.diagnostic === 'string' && error.diagnostic !== '')
            ? error.diagnostic
            : typeof error.message === 'string' && error.message !== ''
              ? error.message
              : (typeof error.code === 'string' ? error.code : '')
        const kind = result.packageResult !== undefined && result.packageResult !== null
          ? result.packageResult.kind
          : undefined
        update({
          phase: failed ? 'failed' : cancelled ? 'cancelled' : 'done',
          requestId: null,
          attempt: null,
          tracking: false,
          failure: failed
            ? {
              kind: 'install',
              message: detail !== '' ? detail : (typeof kind === 'string' ? kind : ''),
              pendingBuilds: Array.isArray(result.pendingBuilds) ? result.pendingBuilds.slice() : [],
            }
            : null,
          done: failed || cancelled
            ? null
            : {
              origin: origin === 'external' ? 'external' : 'own',
              name: typeof result.bundle === 'string' ? result.bundle : '',
              version: typeof result.version === 'string' ? result.version : '',
              restart: application === 'restart-required',
              noop: result.changed === false
                && (typeof result.bundle !== 'string' || result.bundle === ''),
              spec: String(state.spec === undefined || state.spec === null ? '' : state.spec).trim(),
            },
        })
      }

      const recover = async function (requestId, message) {
        let value = null
        try {
          const answer = await ctx.remote.pluginManager.waitForInstall(requestId)
          if (answer !== null && typeof answer === 'object' && answer.ok === true && answer.value) value = answer.value
        } catch (error) {
          // Keep the failure text we already have.
        }
        if (disposed || ownedRequestId !== requestId) return
        if (value) {
          settle(value, 'own', requestId)
          return
        }
        rememberSettled(requestId)
        ownedRequestId = null
        update({
          phase: 'unknown',
          requestId: null,
          attempt: null,
          failure: { kind: 'install', message: message || '', pendingBuilds: [] },
        })
      }

      const start = function (approvedBuilds, subject, registry) {
        if (disposed || isBusy()) return
        const spec = String(state.spec === undefined || state.spec === null ? '' : state.spec).trim()
        if (spec === '') {
          update({ phase: 'idle', failure: { kind: 'input', message: '', pendingBuilds: [] } })
          return
        }
        writeStored({ spec: spec, enable: state.enable !== false })
        const requestId = newRequestId()
        ownedRequestId = requestId
        followedRequestId = null
        update({
          phase: 'starting',
          requestId: requestId,
          attempt: null,
          log: '',
          failure: null,
          done: null,
          tracking: false,
          subject: subject === undefined ? null : subject,
        })
        const chosenRegistry = typeof registry === 'string' && registry !== '' ? registry : state.sourceRegistry
        const options = { enabled: state.enable !== false, requestId: requestId }
        if (typeof chosenRegistry === 'string' && chosenRegistry !== '') options.registry = chosenRegistry
        if (Array.isArray(approvedBuilds) && approvedBuilds.length > 0) options.approvedBuilds = approvedBuilds.slice()
        let pending
        try {
          pending = ctx.remote.pluginManager.installBundle(spec, options)
        } catch (error) {
          void recover(requestId, messageOf(error))
          return
        }
        Promise.resolve(pending).then(function (answer) {
          if (disposed || ownedRequestId !== requestId) return
          if (answer === null || typeof answer !== 'object' || answer.ok !== true) {
            const failure = answer !== null && typeof answer === 'object' ? answer.error : undefined
            void recover(requestId, failure === undefined ? '' : messageOf(failure))
            return
          }
          settle(answer.value, 'own', requestId)
        }, function (error) {
          if (disposed || ownedRequestId !== requestId) return
          void recover(requestId, messageOf(error))
        })
      }

      const follow = async function (requestId, phase, attempt) {
        followedRequestId = requestId
        update({
          phase: phase,
          requestId: requestId,
          attempt: attempt,
          log: '',
          failure: null,
          done: null,
          tracking: true,
        })
        let value = null
        try {
          const answer = await ctx.remote.pluginManager.waitForInstall(requestId)
          if (answer !== null && typeof answer === 'object' && answer.ok === true && answer.value) value = answer.value
        } catch (error) {
          // The run stays unconfirmed.
        }
        if (disposed || followedRequestId !== requestId) return
        if (value) {
          settle(value, 'external', requestId)
          return
        }
        rememberSettled(requestId)
        followedRequestId = null
        update({
          phase: 'unknown',
          requestId: null,
          attempt: null,
          tracking: false,
          failure: { kind: 'install', message: '', pendingBuilds: [] },
        })
      }

      /** The Host's phase announcement: ours while we run, otherwise a run started elsewhere. */
      const observeState = function (progress) {
        if (disposed || progress === null || typeof progress !== 'object') return
        const requestId = progress.requestId
        if (typeof requestId !== 'string' || requestId === '') return
        const phase = progress.phase === 'installing'
          ? 'running'
          : progress.phase === 'cancelling'
            ? 'cancelling'
            : progress.phase === 'applying' ? 'applying' : null
        if (phase === null) return
        const raw = progress.attempt
        const attempt = raw !== null && raw !== undefined && typeof raw === 'object'
          ? { registry: raw.registry === undefined ? null : raw.registry, index: raw.index, total: raw.total }
          : null
        if (state.requestId === requestId) {
          update({ phase: phase, attempt: attempt })
          return
        }
        // A settled run's late announcement must not reopen the dock as an unknown run.
        if (settledRequests.indexOf(requestId) >= 0) return
        // Another run started from the built-in dialog while ours holds the dock.
        if (ownedRequestId !== null || isBusy()) return
        // Only a run's own start announcement is adopted; a late `applying` names no live run.
        if (progress.phase !== 'installing') return
        void follow(requestId, phase, attempt)
      }

      const observeLog = function (chunk) {
        if (disposed || chunk === null || typeof chunk !== 'object') return
        if (!state.requestId || chunk.requestId !== state.requestId) return
        const raw = typeof chunk.text === 'string' ? chunk.text : ''
        if (raw === '') return
        // Chunks split mid-line, and pnpm redraws progress with carriage returns, so the
        // dock keeps the run's text exactly as streamed instead of rebuilding rows.
        let log = state.log + raw
        if (log.length > LOG_CHARS) {
          const cut = log.length - LOG_CHARS
          const nextBreak = log.indexOf('\n', cut)
          log = nextBreak >= 0 ? log.slice(nextBreak + 1) : log.slice(cut)
        }
        update({ log: log })
      }

      const cancel = function () {
        const requestId = state.requestId
        if (disposed || !requestId || state.phase === 'cancelling') return
        update({ phase: 'cancelling' })
        let pending
        try {
          pending = ctx.remote.pluginManager.cancelInstall(requestId)
        } catch (error) {
          update({ phase: 'unknown', attempt: null })
          return
        }
        Promise.resolve(pending).then(function (answer) {
          if (disposed || state.requestId !== requestId) return
          if (answer === null || typeof answer !== 'object' || answer.ok !== true) {
            const failure = answer !== null && typeof answer === 'object' ? answer.error : undefined
            update({
              phase: 'unknown',
              attempt: null,
              failure: { kind: 'install', message: failure === undefined ? '' : messageOf(failure), pendingBuilds: [] },
            })
            return
          }
          const status = answer.value !== null && typeof answer.value === 'object' ? answer.value.status : undefined
          if (status === 'too-late') {
            update({ phase: 'applying' })
            return
          }
          if (status === 'not-running') update({ phase: 'unknown', requestId: null, attempt: null })
          // 'cancelled' settles through the install call that is still in flight.
        }, function () {
          if (!disposed) update({ phase: 'unknown', attempt: null })
        })
      }

      return {
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
        getSnapshot: function () { return state },
        isBusy: isBusy,
        summary: summarize,
        open: function () { update({ open: true, minimized: false }) },
        close: function () { update({ open: false }) },
        minimize: function () { update({ minimized: true }) },
        restore: function () { update({ open: true, minimized: false }) },
        toggle: function () {
          if (state.open && !state.minimized) update({ minimized: true })
          else update({ open: true, minimized: false })
        },
        setSpec: function (value) {
          update({ spec: typeof value === 'string' ? value : '', subject: null, sourceRegistry: null })
        },
        setEnable: function (value) { writeStored({ enable: value === true }); update({ enable: value === true }) },
        setPosition: function (position) { update({ position: position }) },
        commitPosition: function () { writeStored({ position: state.position }) },
        resetPosition: function () { writeStored({ position: null }); update({ position: null }) },
        start: start,
        cancel: cancel,
        /**
         * Install one exact target from another surface (the aggregated tab):
         * opens the dock, adopts the spec, and starts the run there.
         * @returns whether a run started.
         */
        install: function (target) {
          if (disposed || isBusy()) return false
          const spec = target !== null && target !== undefined && typeof target.spec === 'string'
            ? target.spec.trim()
            : ''
          if (spec === '') return false
          const name = typeof target.name === 'string' && target.name !== '' ? target.name : spec
          const registry = typeof target.registry === 'string' && target.registry !== '' ? target.registry : null
          update({ open: true, minimized: false, spec: spec, subject: null, sourceRegistry: registry })
          start(undefined, {
            name: name,
            title: typeof target.title === 'string' && target.title !== '' ? target.title : name,
            version: typeof target.version === 'string' ? target.version : '',
          }, registry === null ? undefined : registry)
          return true
        },
        observeState: observeState,
        observeLog: observeLog,
        dispose: function () {
          disposed = true
          listeners.clear()
        },
      }
    }

    /** Same silhouette as the package icon, drawn in the current text color. */
    function Glyph(props) {
      const size = typeof props.size === 'number' ? props.size : 16
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': 'true', focusable: 'false',
      },
        h('rect', {
          x: 4.6, y: 6.6, width: 20, height: 16, rx: 3.2,
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, opacity: 0.55,
        }),
        h('rect', { x: 13, y: 13.4, width: 18.4, height: 14.6, rx: 3, fill: 'currentColor' }),
        h('path', {
          d: 'M22.2 16.7V21.6M19.3 19.1L22.2 22L25.1 19.1',
          fill: 'none', stroke: 'var(--dsw-alias-bg-overlay)', strokeWidth: 2.2,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        }),
      )
    }

    function MinusGlyph() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M3 7h8', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
      )
    }

    function CloseGlyph() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true', focusable: 'false' },
        h('path', {
          d: 'M4 4l6 6M10 4l-6 6', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round',
        }),
      )
    }

    const CSS = [
      '.pid-layer.pid-layer{position:fixed;inset:0;pointer-events:none;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary);font-family:inherit}',
      '.pid-panel{pointer-events:auto;position:absolute;display:flex;flex-direction:column;width:392px;max-width:calc(100vw - 24px);max-height:min(560px,calc(100vh - 24px));background:var(--dsw-alias-bg-overlay);border:0.5px solid var(--dsw-alias-border-l2);border-radius:12px;box-shadow:0 16px 40px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);overflow:hidden}',
      '.pid-head{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 12px;border-bottom:0.5px solid var(--dsw-alias-border-l1);cursor:grab;touch-action:none;user-select:none}',
      '.pid-head[data-dragging="true"]{cursor:grabbing}',
      '.pid-head-icon{display:grid;place-items:center;flex:none;width:20px;height:20px;color:var(--dsw-alias-brand-primary)}',
      '.pid-title{min-width:0;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pid-head-status{display:flex;align-items:center;gap:5px;margin-left:auto;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.pid-head-actions{display:flex;align-items:center;gap:2px;margin-left:2px}',
      '.pid-icon-btn{display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.pid-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pid-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pid-body{display:flex;flex-direction:column;gap:10px;padding:12px;min-height:0;overflow-y:auto}',
      '.pid-field{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.pid-label{font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.pid-input{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;outline:none}',
      '.pid-input::placeholder{color:var(--dsw-alias-label-secondary)}',
      '.pid-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}',
      '.pid-input:disabled{opacity:.6}',
      '.pid-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.pid-check{display:flex;align-items:center;gap:6px;margin-right:auto;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.pid-check input{width:13px;height:13px;margin:0;accent-color:var(--dsw-alias-brand-primary)}',
      '.pid-btn{height:30px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;white-space:nowrap;cursor:pointer}',
      '.pid-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.pid-btn:disabled{opacity:.45;cursor:default}',
      '.pid-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pid-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}',
      '.pid-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}',
      '.pid-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.pid-status{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.pid-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}',
      '.pid-dot[data-tone="busy"]{background:var(--dsw-alias-brand-primary);animation:pid-pulse 1.2s ease-in-out infinite}',
      '.pid-dot[data-tone="done"]{background:var(--dsw-alias-state-success-primary)}',
      '.pid-dot[data-tone="error"]{background:var(--dsw-alias-state-error-primary)}',
      '.pid-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary)}',
      '.pid-bar{height:2px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
      '.pid-bar>span{display:block;width:38%;height:100%;border-radius:2px;background:var(--dsw-alias-brand-primary);animation:pid-slide 1.15s ease-in-out infinite}',
      '.pid-note{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}',
      '.pid-error{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;overflow-wrap:anywhere}',
      '.pid-success{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}',
      '.pid-log{margin:0;padding:8px 10px;max-height:168px;overflow:auto;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}',
      '.pid-log:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pid-pill{pointer-events:auto;position:absolute;right:20px;bottom:20px;display:flex;align-items:center;gap:8px;height:34px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:17px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer;box-shadow:0 8px 24px color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent)}',
      '.pid-pill:hover{background:var(--dsw-alias-bg-layer-1)}',
      '.pid-pill:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.pid-pill-text{max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pid-pill-progress{width:28px;height:2px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
      '.pid-pill-progress>span{display:block;width:40%;height:100%;background:var(--dsw-alias-brand-primary);animation:pid-slide 1.15s ease-in-out infinite}',
      '.pid-menu{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:72px;padding:12px 16px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}',
      '.pid-menu:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.pid-menu:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
      '.pid-menu-icon{display:grid;place-items:center;flex:none;width:16px;height:16px;color:var(--dsw-alias-label-secondary)}',
      '.pid-menu-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}',
      '.pid-menu-title{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:500}',
      '.pid-menu-desc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.pid-launcher{position:relative;flex:none;display:flex;align-items:center;justify-content:center;width:38px;height:42px;margin:8px 0 0;padding:0;border:0;border-radius:12px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.pid-launcher[data-active="true"]{color:var(--dsw-alias-brand-primary)}',
      '.pid-launcher:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pid-launcher:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
      '.pid-launcher-dot{position:absolute;top:9px;right:7px;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);animation:pid-pulse 1.2s ease-in-out infinite}',
      '.pid-subject{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.pidm-section{display:flex;flex-direction:column;gap:12px}',
      '.pidm-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.pidm-search{flex:1;min-width:180px}',
      '.pidm-select{height:30px;max-width:220px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;cursor:pointer}',
      '.pidm-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pidm-dir{width:30px;height:30px;padding:0;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;cursor:pointer}',
      '.pidm-dir:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pidm-dir:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pidm-intro{margin:0}',
      '.pidm-sources{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
      '.pidm-chip{display:inline-flex;align-items:center;gap:6px;max-width:220px;height:24px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pidm-chip[data-tone="error"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.pidm-chip-count{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}',
      '.pidm-categories{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
      '.pidm-cat{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 9px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}',
      '.pidm-cat:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pidm-cat[data-active="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}',
      '.pidm-cat:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pidm-cat-count{color:inherit;opacity:.7;font-variant-numeric:tabular-nums}',
      '.pidm-chip[data-tone="muted"]{opacity:.55}',
      '.pidm-cards{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none}',
      '.pidm-card{position:relative;display:flex;align-items:center;gap:14px;margin:0 -8px;padding:8px;border-radius:var(--dsw-radius-xl)}',
      '.pidm-open{max-width:100%;padding:0;border:0;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:20px;font-weight:500;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pidm-open::after{content:"";position:absolute;inset:0;border-radius:var(--dsw-radius-xl)}',
      '.pidm-open:focus-visible{outline:none}',
      '.pidm-open:focus-visible::after{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.pidm-detail{display:flex;flex-direction:column;gap:14px}',
      '.pidm-detail-bar{display:flex;align-items:center;gap:8px}',
      '.pidm-back{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;padding:0;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;cursor:pointer}',
      '.pidm-back:hover{color:var(--dsw-alias-label-primary)}',
      '.pidm-back:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.pidm-detail-head{display:flex;align-items:flex-start;gap:14px}',
      '.pidm-detail-titles{display:flex;flex:1;flex-direction:column;gap:2px;min-width:0}',
      '.pidm-detail-title{margin:0;font-size:20px;line-height:28px;font-weight:500;overflow-wrap:anywhere}',
      '.pidm-detail-desc{margin:0;font-size:13.5px;line-height:21px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.pidm-detail-links{display:flex;flex-wrap:wrap;gap:14px;font-size:12.5px}',
      '.pidm-detail-section{display:flex;flex-direction:column;gap:8px;margin-top:4px}',
      '.pidm-detail-sub{margin:0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.pidm-detail-error{display:flex;flex-direction:column;gap:8px}',
      '.pidm-version-list{display:flex;flex-direction:column;margin:0;padding:0;list-style:none}',
      '.pidm-version-row{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:0.5px solid var(--dsw-alias-border-l1)}',
      '.pidm-version-row:last-child{border-bottom:0}',
      '.pidm-version-main{display:flex;flex:1;flex-direction:column;gap:2px;min-width:0}',
      '.pidm-version-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
      '.pidm-version-name{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;color:var(--dsw-alias-label-primary)}',
      '.pidm-version-date{font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-version-spacer{flex:1}',
      '.pidm-facts{display:flex;flex-direction:column;margin:0}',
      '.pidm-fact{display:flex;align-items:flex-start;gap:16px;padding:9px 0;border-bottom:0.5px solid var(--dsw-alias-border-l1)}',
      '.pidm-fact:last-child{border-bottom:0}',
      '.pidm-fact dt{flex:none;width:84px;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-fact dd{flex:1;min-width:0;margin:0;text-align:right;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}',
      '.pidm-fact dd code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-primary);word-break:break-all}',
      '.pidm-fact-tags{display:inline-flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}',
      '.pidm-detail-failure{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
      '.pidm-detail-failure-text{min-width:0;overflow-wrap:anywhere}',
      '.pidm-mini-btn{height:24px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}',
      '.pidm-mini-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pidm-mini-btn:disabled{opacity:.45;cursor:default}',
      '.pidm-md{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.pidm-md > * + *{margin-top:8px}',
      '.pidm-md-h{margin:14px 0 0;font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.pidm-md-p{margin:0}',
      '.pidm-md-list{margin:0;padding-left:20px}',
      '.pidm-md-quote{margin:0;padding-left:12px;border-left:2px solid var(--dsw-alias-border-l2)}',
      '.pidm-md-code{margin:0;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:17px;overflow:auto}',
      '.pidm-md-inline-code{padding:1px 4px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);font-size:12px}',
      '.pidm-md-link{color:var(--dsw-alias-brand-primary);text-decoration:none}',
      '.pidm-md-link:hover{text-decoration:underline}',
      '.pidm-md-hr{margin:12px 0;border:0;border-top:0.5px solid var(--dsw-alias-border-l1)}',
      '@media (hover:hover){.pidm-card:hover{background:var(--dsw-alias-interactive-bg-hover)}}',
      '.pidm-icon{display:flex;flex:none;align-items:center;justify-content:center;width:48px;height:48px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);color:var(--dsw-alias-label-secondary);overflow:hidden}',
      '.pidm-icon img{width:32px;height:32px;object-fit:contain}',
      '.pidm-main{display:flex;flex:1;flex-direction:column;gap:2px;min-width:0}',
      '.pidm-title-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;min-width:0}',
      '.pidm-name{font-size:14px;line-height:20px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pidm-pkg{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pidm-desc{display:-webkit-box;margin:0;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:2px}',
      '.pidm-tag{padding:1px 6px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.pidm-tag[data-tone="brand"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.pidm-tag[data-tone="done"]{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
      '.pidm-tag[data-tone="warn"]{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}',
      '.pidm-tag[data-tone="error"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.pidm-end{position:relative;z-index:1;display:flex;flex:none;align-items:center;gap:8px}',
      '.pidm-note{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-count{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-error{margin:0;font-size:12.5px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
      '.pidm-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 0;text-align:center;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}',
      '.pidm-loading{display:flex;flex-direction:column;gap:10px}',
      '.pidm-skeleton{display:flex;flex-direction:column;gap:10px}',
      '.pidm-skel-row{display:flex;align-items:center;gap:14px;margin:0 -8px;padding:8px}',
      '.pidm-skel-icon{flex:none;width:48px;height:48px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-2);animation:pid-pulse 1.6s ease-in-out infinite}',
      '.pidm-skel-main{display:flex;flex:1;flex-direction:column;gap:8px;min-width:0}',
      '.pidm-skel-line{height:12px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);animation:pid-pulse 1.6s ease-in-out infinite}',
      '.pidm-skel-short{width:45%}',
      '.pidm-chip[data-tone="loading"]{opacity:.75}',
      '.pidm-empty .pid-bar{width:120px}',
      '@keyframes pid-pulse{0%,100%{opacity:1}50%{opacity:.35}}',
      '@keyframes pid-slide{0%{transform:translateX(-110%)}100%{transform:translateX(270%)}}',
      '@media (prefers-reduced-motion:reduce){.pid-dot[data-tone="busy"],.pid-bar>span,.pid-pill-progress>span,.pid-launcher-dot{animation:none}}',
    ].join('\n')

    /** Keep a stored position on screen: the whole panel horizontally, its head vertically. */
    function clampPosition(position) {
      const maxLeft = Math.max(8, (window.innerWidth || 1024) - 392 - 8)
      const maxTop = Math.max(8, (window.innerHeight || 768) - 96)
      return {
        left: Math.min(Math.max(8, Number(position.left) || 8), maxLeft),
        top: Math.min(Math.max(8, Number(position.top) || 8), maxTop),
      }
    }

    function panelStyle(position) {
      if (position === null || position === undefined) return { right: '20px', bottom: '20px' }
      const clamped = clampPosition(position)
      return { left: clamped.left + 'px', top: clamped.top + 'px' }
    }

    /** The floating surface: spec, live log, outcome, and a minimized status pill. */
    function InstallDock(props) {
      const t = props.t
      const dock = props.dock
      const state = useSyncExternalStore(dock.subscribe, dock.getSnapshot)
      const panelRef = useRef(null)
      const logRef = useRef(null)
      const inputRef = useRef(null)
      const dragRef = useRef(null)
      const [dragging, setDragging] = useState(false)
      const inputId = useId()
      const summary = dock.summary()
      const summaryText = text(t, summary.key, summary.params)
      const busy = dock.isBusy()

      useEffect(function () {
        const element = logRef.current
        if (element) element.scrollTop = element.scrollHeight
      }, [state.log, state.phase])

      useEffect(function () {
        if (!state.open) return undefined
        const onKeyDown = function (event) {
          if (event.key === 'Escape') dock.close()
        }
        document.addEventListener('keydown', onKeyDown)
        return function () { document.removeEventListener('keydown', onKeyDown) }
      }, [state.open, dock])

      useEffect(function () {
        if (!state.open || dock.isBusy()) return
        const input = inputRef.current
        if (input) input.focus()
      }, [state.open, dock])

      useEffect(function () {
        if (!state.position) return undefined
        const onResize = function () { dock.setPosition(clampPosition(state.position)) }
        window.addEventListener('resize', onResize)
        return function () { window.removeEventListener('resize', onResize) }
      }, [state.position, dock])

      if (!state.open) return null

      const dot = function (tone) {
        return h('span', { className: 'pid-dot', 'data-tone': tone, 'aria-hidden': 'true' })
      }

      if (state.minimized) {
        return h('div', { className: 'pid-layer' },
          h('style', null, CSS),
          h('button', {
            type: 'button',
            className: 'pid-pill',
            title: text(t, 'restore'),
            onClick: function () { dock.restore() },
          },
            dot(summary.tone),
            h('span', { className: 'pid-pill-text' },
              summaryText + (!state.tracking && state.spec ? ' · ' + state.spec : '')),
            busy ? h('span', { className: 'pid-pill-progress', 'aria-hidden': 'true' }, h('span', null)) : null,
          ),
        )
      }

      const onPointerDown = function (event) {
        if (event.button !== undefined && event.button !== 0) return
        const target = event.target
        if (target && typeof target.closest === 'function' && target.closest('[data-pid-nodrag]')) return
        const panel = panelRef.current
        if (!panel) return
        const rect = panel.getBoundingClientRect()
        dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, moved: false }
        setDragging(true)
        if (typeof event.currentTarget.setPointerCapture === 'function') {
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch (error) { /* capture is optional */ }
        }
        event.preventDefault()
      }

      const onPointerMove = function (event) {
        const drag = dragRef.current
        const panel = panelRef.current
        if (!drag || !panel) return
        const width = panel.offsetWidth || 392
        const height = panel.offsetHeight || 320
        drag.moved = true
        const maxLeft = Math.max(8, (window.innerWidth || 1024) - width - 8)
        const maxTop = Math.max(8, (window.innerHeight || 768) - Math.min(height, 96) - 8)
        dock.setPosition({
          left: Math.min(Math.max(8, event.clientX - drag.dx), maxLeft),
          top: Math.min(Math.max(8, event.clientY - drag.dy), maxTop),
        })
      }

      const onPointerUp = function (event) {
        const drag = dragRef.current
        dragRef.current = null
        setDragging(false)
        if (typeof event.currentTarget.releasePointerCapture === 'function') {
          try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (error) { /* already released */ }
        }
        if (drag && drag.moved) dock.commitPosition()
      }

      const failure = state.failure
      const pending = failure && Array.isArray(failure.pendingBuilds) ? failure.pendingBuilds : []
      const done = state.done
      const specText = String(state.spec === undefined || state.spec === null ? '' : state.spec).trim()
      const installedNow = state.phase === 'done' && done !== null
        && typeof done.spec === 'string' && done.spec === specText

      return h('div', { className: 'pid-layer' },
        h('style', null, CSS),
        h('section', {
          ref: panelRef,
          className: 'pid-panel',
          role: 'dialog',
          'aria-label': text(t, 'dockTitle'),
          style: panelStyle(state.position),
        },
          h('div', {
            className: 'pid-head',
            'data-dragging': dragging ? 'true' : 'false',
            onPointerDown: onPointerDown,
            onPointerMove: onPointerMove,
            onPointerUp: onPointerUp,
            onPointerCancel: onPointerUp,
            onDoubleClick: function () { dock.resetPosition() },
          },
            h('span', { className: 'pid-head-icon' }, h(Glyph, { size: 16 })),
            h('span', { className: 'pid-title' }, text(t, 'dockTitle')),
            h('span', { className: 'pid-head-status', role: 'status', 'aria-live': 'polite' },
              dot(summary.tone),
              h('span', null, summaryText)),
            h('div', { className: 'pid-head-actions', 'data-pid-nodrag': '' },
              h('button', {
                type: 'button', className: 'pid-icon-btn', title: text(t, 'minimize'),
                'aria-label': text(t, 'minimize'), onClick: function () { dock.minimize() },
              }, h(MinusGlyph)),
              h('button', {
                type: 'button', className: 'pid-icon-btn', title: text(t, 'close'),
                'aria-label': text(t, 'close'), onClick: function () { dock.close() },
              }, h(CloseGlyph)),
            ),
          ),
          h('div', { className: 'pid-body' },
            busy ? h('div', { className: 'pid-bar', 'aria-hidden': 'true' }, h('span', null)) : null,
            state.subject !== null && state.subject !== undefined
              ? h('p', { className: 'pid-subject' },
                text(t, 'subjectLine', {
                  name: state.subject.title !== '' ? state.subject.title : state.subject.name,
                  version: state.subject.version !== '' ? ' · ' + state.subject.version : '',
                }))
              : null,
            h('div', { className: 'pid-field' },
              h('label', { className: 'pid-label', htmlFor: inputId }, text(t, 'specLabel')),
              h('input', {
                id: inputId,
                ref: inputRef,
                className: 'pid-input',
                type: 'text',
                value: state.spec,
                placeholder: text(t, 'specPlaceholder'),
                disabled: busy,
                spellCheck: false,
                autoComplete: 'off',
                onChange: function (event) { dock.setSpec(event.currentTarget.value) },
                onKeyDown: function (event) {
                  if (event.key !== 'Enter' || busy) return
                  event.preventDefault()
                  dock.start()
                },
              }),
            ),
            h('div', { className: 'pid-row' },
              h('label', { className: 'pid-check' },
                h('input', {
                  type: 'checkbox',
                  checked: state.enable !== false,
                  disabled: busy,
                  onChange: function (event) { dock.setEnable(event.currentTarget.checked) },
                }),
                h('span', null, text(t, 'enableAfter')),
              ),
              busy
                ? h('button', {
                  type: 'button', className: 'pid-btn pid-btn-danger',
                  disabled: state.phase === 'cancelling',
                  onClick: function () { dock.cancel() },
                }, text(t, 'cancel'))
                : h('button', {
                  type: 'button',
                  className: 'pid-btn pid-btn-primary',
                  disabled: installedNow || specText === '',
                  title: installedNow ? text(t, 'dockInstalled') : undefined,
                  onClick: function () { dock.start() },
                }, text(t, installedNow ? 'dockInstalled' : state.phase === 'failed' ? 'retry' : 'install')),
            ),
            failure !== null && state.phase === 'failed'
              ? h('div', { className: 'pid-field' },
                h('p', { className: 'pid-error', role: 'alert' },
                  failure.message !== '' ? failure.message : text(t, 'failedNoDetail')),
                pending.length > 0
                  ? h('p', { className: 'pid-note' }, text(t, 'pendingBuilds', { list: pending.join(', ') }))
                  : null,
                pending.length > 0
                  ? h('p', { className: 'pid-note' }, text(t, 'approveCaution'))
                  : null,
                pending.length > 0
                  ? h('button', {
                    type: 'button', className: 'pid-btn',
                    onClick: function () { dock.start(pending) },
                  }, text(t, 'approveBuilds'))
                  : null,
              )
              : null,
            failure !== null && failure.kind === 'input'
              ? h('p', { className: 'pid-error' }, text(t, 'specEmpty'))
              : null,
            state.phase === 'done' && done !== null
              ? h('div', { className: 'pid-field' },
                done.noop
                  ? h('p', { className: 'pid-note' }, text(t, 'noChangeHint'))
                  : h('p', { className: 'pid-success' },
                    text(t, 'installedAs', {
                      name: done.name !== '' ? done.name : text(t, 'installedFallbackName'),
                      version: done.version !== '' ? ' · ' + done.version : '',
                    })),
                done.restart ? h('p', { className: 'pid-note' }, text(t, 'restartHint')) : null,
                done.origin === 'external' ? h('p', { className: 'pid-note' }, text(t, 'externalDoneHint')) : null,
              )
              : null,
            state.phase === 'cancelled' ? h('p', { className: 'pid-note' }, text(t, 'cancelledHint')) : null,
            state.phase === 'unknown'
              ? h('div', { className: 'pid-field' },
                h('p', { className: 'pid-error', role: 'alert' }, text(t, 'unknownHint')),
                failure !== null && failure.message !== ''
                  ? h('p', { className: 'pid-note' }, failure.message)
                  : null)
              : null,
            state.tracking ? h('p', { className: 'pid-note', role: 'status' }, text(t, 'trackingHint')) : null,
            state.log !== ''
              ? h('pre', {
                ref: logRef, className: 'pid-log', tabIndex: 0, 'aria-label': text(t, 'logLabel'),
              }, state.log)
              : null,
            h('p', { className: 'pid-note' }, text(t, 'hint')),
          ),
        ),
      )
    }

    /** The Plugins page's picker: an additive row that opens the dock. */
    function OpenFromMenu(props) {
      const t = props.t
      const dock = props.dock
      return h(React.Fragment, null,
        h('style', null, CSS),
        h('button', {
          type: 'button',
          className: 'pid-menu',
          role: 'menuitem',
          onClick: function () {
            if (typeof props.onDismiss === 'function') props.onDismiss()
            dock.open()
          },
        },
          h('span', { className: 'pid-menu-icon' }, h(Glyph, { size: 16 })),
          h('span', { className: 'pid-menu-text' },
            h('span', { className: 'pid-menu-title' }, text(t, 'menuTitle')),
            h('span', { className: 'pid-menu-desc' }, text(t, 'menuDescription')),
          ),
        ),
      )
    }

    /** The sidebar-foot launcher: reachable from any Session, with a running marker. */
    function SidebarLauncher(props) {
      const t = props.t
      const dock = props.dock
      const state = useSyncExternalStore(dock.subscribe, dock.getSnapshot)
      const busy = dock.isBusy()
      // The footer row is shared with the host's own action; this seat only exists
      // while the dock is on screen or a run is under way.
      if (!state.open && !busy) return null
      const label = text(t, 'launcher')
      return h(React.Fragment, null,
        h('style', null, CSS),
        h('button', {
          type: 'button',
          className: 'pid-launcher',
          'data-active': state.open && !state.minimized ? 'true' : 'false',
          title: label,
          'aria-label': label,
          'aria-expanded': state.open && !state.minimized ? 'true' : 'false',
          onClick: function () { dock.toggle() },
        },
          h(Glyph, { size: 18 }),
          busy ? h('span', { className: 'pid-launcher-dot', 'aria-hidden': 'true' }) : null,
        ),
      )
    }

    // ---------------------------------------------------------------------------
    // Multi-source discovery: the Plugins page tab that merges every configured
    // market index, dedupes packages by name, and installs the best compatible
    // version through the floating dock instead of the page's modal dialog.
    // ---------------------------------------------------------------------------

    /** The Host's largest search page (`pluginMarket.search` limit). */
    const MARKET_LIMIT = 60
    /** Quiet time after a keystroke before the sources are asked again. */
    const MARKET_TEXT_DELAY = 260

    function parseSemver(version) {
      if (typeof version !== 'string') return null
      const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(version.trim())
      if (!match) return null
      return {
        core: [Number(match[1]), Number(match[2]), Number(match[3])],
        pre: match[4] === undefined ? '' : match[4],
      }
    }

    /** SemVer prerelease precedence: numeric identifiers compare as numbers, not as text. */
    function comparePrerelease(left, right) {
      const leftParts = left.split('.')
      const rightParts = right.split('.')
      const length = Math.max(leftParts.length, rightParts.length)
      for (let index = 0; index < length; index += 1) {
        const a = leftParts[index]
        const b = rightParts[index]
        if (a === undefined) return -1
        if (b === undefined) return 1
        const aNumeric = /^\d+$/.test(a)
        const bNumeric = /^\d+$/.test(b)
        if (aNumeric && bNumeric) {
          const difference = Number(a) - Number(b)
          if (difference !== 0) return difference
        } else if (aNumeric) return -1
        else if (bNumeric) return 1
        else if (a !== b) return a < b ? -1 : 1
      }
      return 0
    }

    function compareSemver(a, b) {
      const left = parseSemver(a)
      const right = parseSemver(b)
      if (left === null && right === null) return 0
      if (left === null) return -1
      if (right === null) return 1
      for (let index = 0; index < 3; index += 1) {
        if (left.core[index] !== right.core[index]) return left.core[index] - right.core[index]
      }
      if (left.pre === right.pre) return 0
      if (left.pre === '') return 1
      if (right.pre === '') return -1
      return comparePrerelease(left.pre, right.pre)
    }

    function isPrerelease(version) {
      const parsed = parseSemver(version)
      return parsed !== null && parsed.pre !== ''
    }

    /**
     * One version to install: an index's own default when it is installable,
     * else the highest compatible release, else the highest compatible, else
     * any listed version.
     */
    function pickInstallVersion(versions, preferred) {
      const usable = versions.filter(function (version) {
        return typeof version.spec === 'string' && version.spec !== ''
      })
      if (usable.length === 0) return null
      const compatible = usable.filter(function (version) { return version.compatible })
      const pool = compatible.length > 0 ? compatible : usable
      const preferredPool = preferred === undefined || preferred === null
        ? []
        : pool.filter(function (version) { return preferred.indexOf(version.version) >= 0 })
      const sorted = (preferredPool.length > 0 ? preferredPool : pool).slice().sort(function (left, right) {
        const leftPre = isPrerelease(left.version) ? 1 : 0
        const rightPre = isPrerelease(right.version) ? 1 : 0
        if (leftPre !== rightPre) return leftPre - rightPre
        return compareSemver(right.version, left.version)
      })
      const chosen = sorted[0]
      return {
        version: chosen.version,
        spec: chosen.spec,
        registry: chosen.registry,
        compatible: chosen.compatible,
        sourceUrl: Array.isArray(chosen.sources) && chosen.sources.length > 0 ? chosen.sources[0] : null,
      }
    }

    /**
     * Merge per-source pages into one entry per package name, keeping every
     * source that lists it and every version any source offers.
     */
    function mergeListings(groups, labelTitleOf) {
      const order = []
      const byName = new Map()
      for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
        const group = groups[groupIndex]
        for (let entryIndex = 0; entryIndex < group.entries.length; entryIndex += 1) {
          const entry = group.entries[entryIndex]
          if (entry === null || typeof entry !== 'object' || typeof entry.name !== 'string') continue
          let merged = byName.get(entry.name)
          if (merged === undefined) {
            merged = {
              name: entry.name,
              title: entry.title,
              description: entry.description,
              icon: entry.icon,
              author: entry.author,
              homepage: entry.homepage,
              repository: entry.repository,
              keywords: entry.metadata !== null && entry.metadata !== undefined && Array.isArray(entry.metadata.keywords)
                ? entry.metadata.keywords.slice(0, 6)
                : [],
              labels: entry.metadata !== null && entry.metadata !== undefined && Array.isArray(entry.metadata.labels)
                ? entry.metadata.labels.slice()
                : [],
              sources: [],
              versions: [],
              preferred: [],
              sortKeys: {},
              category: entry.metadata !== null && entry.metadata !== undefined
                && typeof entry.metadata.category === 'string'
                ? entry.metadata.category
                : null,
              installation: entry.installation,
            }
            byName.set(entry.name, merged)
            order.push(merged)
          }
          if (merged.sources.indexOf(group.source.url) < 0) merged.sources.push(group.source.url)
          if (typeof entry.defaultVersion === 'string' && entry.defaultVersion !== ''
            && merged.preferred.indexOf(entry.defaultVersion) < 0) merged.preferred.push(entry.defaultVersion)
          const versions = Array.isArray(entry.versions) ? entry.versions : []
          const labels = entry.metadata !== null && entry.metadata !== undefined && Array.isArray(entry.metadata.labels)
            ? entry.metadata.labels
            : []
          const providedSortKeys = entry.metadata !== null && entry.metadata !== undefined ? entry.metadata.sortKeys : null
          if (providedSortKeys !== null && typeof providedSortKeys === 'object') {
            const sortKeyIds = Object.keys(providedSortKeys)
            for (let sortIndex = 0; sortIndex < sortKeyIds.length; sortIndex += 1) {
              const id = sortKeyIds[sortIndex]
              if (merged.sortKeys[id] === undefined && typeof providedSortKeys[id] === 'number') {
                merged.sortKeys[id] = providedSortKeys[id]
              }
            }
          }
          for (let labelIndex = 0; labelIndex < labels.length; labelIndex += 1) {
            if (merged.labels.indexOf(labels[labelIndex]) < 0) merged.labels.push(labels[labelIndex])
          }
          for (let versionIndex = 0; versionIndex < versions.length; versionIndex += 1) {
            const version = versions[versionIndex]
            if (version === null || typeof version !== 'object' || typeof version.version !== 'string') continue
            const target = version.install !== null && version.install !== undefined ? version.install : null
            const known = merged.versions.filter(function (candidate) {
              return candidate.version === version.version
            })[0]
            const compatible = !(version.compatibility !== null && version.compatibility !== undefined
              && version.compatibility.compatible === false)
            const spec = target !== null && typeof target.spec === 'string' && target.spec !== '' ? target.spec : null
            if (known === undefined) {
              merged.versions.push({
                version: version.version,
                spec: spec,
                registry: target !== null && typeof target.registry === 'string' ? target.registry : undefined,
                compatible: compatible,
                publishedAt: typeof version.publishTimestamp === 'number' ? version.publishTimestamp : null,
                source: version.source !== null && version.source !== undefined ? version.source : null,
                recommended: false,
                sources: [group.source.url],
              })
            } else {
              if (known.sources.indexOf(group.source.url) < 0) known.sources.push(group.source.url)
              // The same version may arrive without its install arguments; the later source supplies them.
              if (known.spec === null && spec !== null) {
                known.spec = spec
                if (target !== null && typeof target.registry === 'string') known.registry = target.registry
              }
              if (compatible) known.compatible = true
              if (known.publishedAt === null && typeof version.publishTimestamp === 'number') known.publishedAt = version.publishTimestamp
              if (known.source === null && version.source !== null && version.source !== undefined) known.source = version.source
            }
          }
          if (typeof entry.defaultVersion === 'string' && entry.defaultVersion !== '') {
            for (let versionIndex = 0; versionIndex < merged.versions.length; versionIndex += 1) {
              if (merged.versions[versionIndex].version === entry.defaultVersion) merged.versions[versionIndex].recommended = true
            }
          }
          const installation = entry.installation
          if (installation !== null && installation !== undefined && typeof installation.status === 'string') {
            const current = merged.installation
            const currentRank = current === null || current === undefined ? 0 : installationRank(current.status)
            if (installationRank(installation.status) > currentRank) merged.installation = installation
          }
        }
      }
      const items = []
      for (let index = 0; index < order.length; index += 1) {
        const merged = order[index]
        const pick = pickInstallVersion(merged.versions, merged.preferred)
        items.push({
          name: merged.name,
          title: merged.title,
          description: merged.description,
          icon: merged.icon,
          author: merged.author,
          homepage: merged.homepage,
          repository: merged.repository,
          keywords: merged.keywords,
          sources: merged.sources,
          category: merged.category,
          labels: merged.labels.map(function (id) {
            return { id: id, title: labelTitleOf(id) }
          }),
          versions: merged.versions
            .slice()
            .sort(function (left, right) { return compareSemver(right.version, left.version) })
            .map(function (version) {
              return {
                version: version.version,
                spec: version.spec,
                registry: version.registry === undefined ? null : version.registry,
                compatible: version.compatible,
                publishedAt: version.publishedAt,
                source: version.source,
                recommended: version.recommended === true,
                prerelease: isPrerelease(version.version),
              }
            }),
          sortKeys: merged.sortKeys,
          publishedAt: merged.versions.reduce(function (latest, version) {
            return typeof version.publishedAt === 'number' && (latest === null || version.publishedAt > latest)
              ? version.publishedAt
              : latest
          }, null),
          detailUrl: pick !== null && pick.sourceUrl !== null ? pick.sourceUrl : (merged.sources[0] || null),
          version: pick === null ? null : pick.version,
          spec: pick === null ? null : pick.spec,
          registry: pick === null ? null : pick.registry,
          compatible: pick === null ? true : pick.compatible,
          installation: merged.installation,
        })
      }
      return items
    }

    /** How strongly an installation status speaks for a merged row: installed facts beat absence. */
    function installationRank(status) {
      if (status === 'installed') return 4
      if (status === 'update-available' || status === 'different-version') return 3
      if (status === 'provided') return 2
      if (status === 'not-installed') return 1
      return 0
    }

    function installedStateOf(item) {
      const installation = item.installation
      if (installation === null || installation === undefined || typeof installation.status !== 'string') return 'not-installed'
      return installation.status
    }

    /**
     * The tab's state: configured sources, the current query, and the merged
     * entries every source answered. A failing source never hides the others.
     */
    // Client-side market cache: the default browse is kept in localStorage so the
    // tab paints instantly after a reload, and the sources are re-read while the
    // page is idle so the next visit starts from a warm cache. What is stored is
    // public index data (titles, packages, versions) plus a "used" flag — never
    // credentials, tokens, or anything about the person using the browser.
    const MARKET_CACHE_KEY = 'dsh.market-hub.market.v1'
    const MARKET_USED_KEY = 'dsh.market-hub.market.used'
    /** A persisted snapshot younger than this is not re-read at boot. */
    const MARKET_CACHE_TTL = 10 * 60 * 1000
    /** An in-memory query answer is reused for this long before the sources are asked again. */
    const MARKET_QUERY_TTL = 2 * 60 * 1000
    /** Idle pass that keeps the Host's index documents (and this cache) warm. */
    const MARKET_IDLE_REFRESH = 5 * 60 * 1000
    /** Delay after boot before the first warm-up read. */
    const MARKET_WARM_DELAY = 4000
    /** Rows persisted per snapshot; enough to paint the first screen. */
    const MARKET_CACHE_ROWS = 150
    /** A source that has not answered in this long is reported instead of awaited forever. */
    const MARKET_SOURCE_TIMEOUT = 20000
    /** Backstop for the whole read: a stalled connection must still produce a message. */
    const MARKET_LOAD_TIMEOUT = 45000

    /** The `remote.pluginMarket` namespace, whichever way this context exposes it. */
    function resolveMarketRemote(ctx) {
      try {
        const direct = typeof ctx.get === 'function' ? ctx.get('remote.pluginMarket') : undefined
        if (direct !== null && direct !== undefined) return direct
      } catch (error) {
        // Fall through to the property forms.
      }
      try {
        const byKey = ctx['remote.pluginMarket']
        if (byKey !== null && byKey !== undefined) return byKey
      } catch (error) {
        // Fall through to the facade property.
      }
      const facade = ctx.remote
      return facade === null || facade === undefined ? undefined : facade.pluginMarket
    }

    function readMarketCache() {
      try {
        const raw = window.localStorage.getItem(MARKET_CACHE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (parsed === null || typeof parsed !== 'object' || parsed.v !== 1 || !Array.isArray(parsed.entries)) return null
        return parsed
      } catch (error) {
        return null
      }
    }

    function writeMarketCache(snapshot) {
      try {
        let body = JSON.stringify(snapshot)
        if (body.length > 1500000) {
          // Entry icons can dominate the payload; the cached list is still useful without them.
          const lean = Object.assign({}, snapshot, {
            entries: snapshot.entries.map(function (entry) {
              return Object.assign({}, entry, { icon: null })
            }),
          })
          body = JSON.stringify(lean)
          if (body.length > 1500000) return
        }
        window.localStorage.setItem(MARKET_CACHE_KEY, body)
      } catch (error) {
        // A full or blocked storage only costs the fast first paint.
      }
    }

    function markMarketUsed() {
      try {
        window.localStorage.setItem(MARKET_USED_KEY, '1')
      } catch (error) {
        // Without the flag the tab simply loads on demand.
      }
    }

    function marketUsedBefore() {
      try {
        return window.localStorage.getItem(MARKET_USED_KEY) === '1'
      } catch (error) {
        return false
      }
    }

    /**
     * The tab's state: configured sources, the merged category catalog, the
     * current query, and the entries every source answered. Results are cached
     * in memory per query and the default browse is persisted; a failing source
     * never hides the others.
     */
    function createMarket(ctx) {
      const listeners = new Set()
      const queryCache = new Map()
      /** Index URL → the category ids that index declares. */
      const catalogs = new Map()
      /** Category id → its declared title and the indexes that declare it. */
      const categoryTitles = new Map()
      /** Label id → its declared title and the indexes that declare it. */
      const labelTitles = new Map()
      /** Index-declared sort key id → its title, initial direction, and the indexes that declare it. */
      const sortKeyTitles = new Map()
      const activeLoads = new Map()
      let disposed = false
      let sequence = 0
      let timer = null
      let idleTimer = null
      let lastLoadAt = 0
      let hydrated = false
      let state = {
        status: 'idle',
        text: '',
        category: null,
        answered: null,
        answeredCategory: null,
        sources: [],
        entries: [],
        categories: [],
        failure: null,
        loading: false,
        truncated: false,
        stale: false,
        cachedAt: 0,
        sort: { kind: 'relevance', direction: 'desc' },
        sortKeys: [],
        selected: null,
        detail: { status: 'idle', markdown: '', origin: '', failure: '', message: '', key: '' },
      }

      const emit = function () {
        const snapshot = Array.from(listeners)
        for (let index = 0; index < snapshot.length; index += 1) {
          try {
            snapshot[index]()
          } catch (error) {
            console.error('install dock: market listener failed', error)
          }
        }
      }

      const patch = function (next) {
        if (disposed) return
        state = Object.assign({}, state, next)
        emit()
      }

      const cacheKey = function (text, category, serverSort) {
        return text + '\u0000' + (category === null || category === undefined ? '' : category)
          + '\u0000' + JSON.stringify(serverSort)
      }

      const rememberCategories = function (url, metadata) {
        const declared = metadata === null || metadata === undefined ? null : metadata.categories
        if (declared === null || typeof declared !== 'object') return
        const ids = new Set()
        const keys = Object.keys(declared)
        for (let index = 0; index < keys.length; index += 1) {
          const id = keys[index]
          ids.add(id)
          let known = categoryTitles.get(id)
          if (known === undefined) {
            const declaration = declared[id]
            known = {
              title: declaration !== null && declaration !== undefined && declaration.title !== undefined
                ? declaration.title
                : id,
              sources: [],
            }
            categoryTitles.set(id, known)
          }
          if (known.sources.indexOf(url) < 0) known.sources.push(url)
        }
        catalogs.set(url, ids)
        const declaredSortKeys = metadata === null || metadata === undefined ? null : metadata.sortKeys
        if (declaredSortKeys !== null && typeof declaredSortKeys === 'object') {
          const keyIds = Object.keys(declaredSortKeys)
          for (let index = 0; index < keyIds.length; index += 1) {
            const id = keyIds[index]
            let knownKey = sortKeyTitles.get(id)
            if (knownKey === undefined) {
              const declaration = declaredSortKeys[id]
              knownKey = {
                title: declaration !== null && declaration !== undefined && declaration.title !== undefined
                  ? declaration.title
                  : id,
                order: declaration !== null && declaration !== undefined && declaration.order === 'asc' ? 'asc' : 'desc',
                sources: [],
              }
              sortKeyTitles.set(id, knownKey)
            }
            if (knownKey.sources.indexOf(url) < 0) knownKey.sources.push(url)
          }
        }
        const declaredLabels = metadata === null || metadata === undefined ? null : metadata.labels
        if (declaredLabels !== null && typeof declaredLabels === 'object') {
          const labelKeys = Object.keys(declaredLabels)
          for (let index = 0; index < labelKeys.length; index += 1) {
            const id = labelKeys[index]
            let knownLabel = labelTitles.get(id)
            if (knownLabel === undefined) {
              const declaration = declaredLabels[id]
              knownLabel = {
                title: declaration !== null && declaration !== undefined && declaration.title !== undefined
                  ? declaration.title
                  : id,
                sources: [],
              }
              labelTitles.set(id, knownLabel)
            }
            if (knownLabel.sources.indexOf(url) < 0) knownLabel.sources.push(url)
          }
        }
      }

      const labelTitleOf = function (id) {
        const known = labelTitles.get(id)
        return known === undefined ? id : known.title
      }

      const sortKeyList = function () {
        const items = []
        sortKeyTitles.forEach(function (entry, id) {
          items.push({ id: id, title: entry.title, order: entry.order })
        })
        return items
      }

      /** What the sources are asked for; client-side sorts reuse the relevance page. */
      const serverSortOf = function (sort) {
        if (sort.kind === 'published') return { kind: 'published', direction: sort.direction === 'asc' ? 'asc' : 'desc' }
        if (sort.kind === 'index') return { kind: 'index' }
        return { kind: 'relevance' }
      }

      const sortValueOf = function (entry, sort) {
        if (sort.kind === 'published') return typeof entry.publishedAt === 'number' ? entry.publishedAt : null
        if (sort.kind === 'key' && entry.sortKeys !== null && entry.sortKeys !== undefined) {
          const value = entry.sortKeys[sort.id]
          return typeof value === 'number' ? value : null
        }
        return null
      }

      /** Published and index-key orders are applied to the merged rows, so sources interleave. */
      const applySort = function (entries, sort) {
        if (sort.kind !== 'published' && sort.kind !== 'key') return entries
        const direction = sort.direction === 'asc' ? 1 : -1
        const decorated = entries.map(function (entry, index) {
          return { entry: entry, index: index, value: sortValueOf(entry, sort) }
        })
        decorated.sort(function (left, right) {
          const a = left.value
          const b = right.value
          // Entries without a value follow every entry that has one, in either direction.
          if (a === null && b === null) return left.index - right.index
          if (a === null) return 1
          if (b === null) return -1
          if (a === b) return left.index - right.index
          return (a < b ? -1 : 1) * direction
        })
        return decorated.map(function (item) { return item.entry })
      }

      const normalizeSort = function (value) {
        if (value === null || value === undefined || typeof value !== 'object') {
          return { kind: 'relevance', direction: 'desc' }
        }
        if (value.kind === 'published' || value.kind === 'key') {
          const direction = value.direction === 'asc' ? 'asc' : 'desc'
          if (value.kind === 'published') return { kind: 'published', direction: direction }
          if (typeof value.id === 'string' && value.id !== '') return { kind: 'key', id: value.id, direction: direction }
        }
        if (value.kind === 'index') return { kind: 'index', direction: 'desc' }
        return { kind: 'relevance', direction: 'desc' }
      }

      const sameSort = function (left, right) {
        if (left.kind !== right.kind) return false
        if (left.kind === 'key' && left.id !== right.id) return false
        if (left.kind === 'published' || left.kind === 'key') return left.direction === right.direction
        return true
      }

      const categoryList = function (entries, withCount) {
        const items = []
        categoryTitles.forEach(function (entry, id) {
          items.push({
            id: id,
            title: entry.title,
            sources: entry.sources.slice(),
            count: withCount
              ? entries.filter(function (item) { return item.category === id }).length
              : 0,
          })
        })
        return items
      }

      const rememberDefault = function (entries, sources, categories, truncated) {
        writeMarketCache({
          v: 1,
          savedAt: Date.now(),
          sources: sources,
          categories: categories,
          entries: entries.slice(0, MARKET_CACHE_ROWS),
          truncated: truncated,
        })
      }

      /** One slow source must not hold the whole list: settle it as a timeout. */
      const withSourceTimeout = function (promise, ms) {
        let timerId = null
        const timeout = new Promise(function (_, reject) {
          timerId = globalThis.setTimeout(function () { reject(new Error('source-timeout')) }, ms)
        })
        const clear = function () {
          if (timerId !== null) {
            globalThis.clearTimeout(timerId)
            timerId = null
          }
        }
        return Promise.race([promise, timeout]).then(function (value) {
          clear()
          return value
        }, function (error) {
          clear()
          throw error
        })
      }

      const runLoad = async function (text, category, refresh, skipCache) {
        const current = sequence + 1
        sequence = current
        const activeSort = state.sort
        const serverSort = serverSortOf(activeSort)
        const key = cacheKey(text, category, serverSort)
        if (!refresh && !skipCache) {
          const cached = queryCache.get(key)
          if (cached !== undefined && Date.now() - cached.at < MARKET_QUERY_TTL) {
            patch({
              status: 'ready',
              loading: false,
              stale: false,
              failure: null,
              entries: applySort(cached.entries, activeSort),
              sources: cached.sources,
              categories: cached.categories,
              sortKeys: sortKeyList(),
              truncated: cached.truncated,
              answered: text,
              answeredCategory: category === undefined ? null : category,
            })
            return
          }
        }
        const selected = category === null || category === undefined ? null : category
        // A different query starts from an empty list; a refresh keeps the rows on screen.
        const changedQuery = state.answered !== text || state.answeredCategory !== selected
        patch({
          loading: true,
          failure: null,
          answered: text,
          answeredCategory: selected,
          ...(changedQuery ? { entries: [], categories: [], truncated: false } : {}),
        })
        // `remote.<namespace>` is its own Cordis service; read it by key first, then
        // through the facade, so a differently-mounted namespace still resolves.
        const marketRemote = resolveMarketRemote(ctx)
        if (marketRemote === null || marketRemote === undefined) {
          patch({ status: 'error', loading: false, failure: { unavailable: true, message: '' } })
          return
        }
        let indexesAnswer
        try {
          indexesAnswer = await marketRemote.listIndexes()
        } catch (error) {
          if (disposed || sequence !== current) return
          const message = messageOf(error)
          patch(state.entries.length > 0
            ? { loading: false, stale: true, failure: { message: message } }
            : { status: 'error', loading: false, failure: { message: message } })
          return
        }
        if (disposed || sequence !== current) return
        if (indexesAnswer === null || typeof indexesAnswer !== 'object' || indexesAnswer.ok !== true) {
          const failure = indexesAnswer !== null && typeof indexesAnswer === 'object' ? indexesAnswer.error : undefined
          const message = failure === undefined ? '' : messageOf(failure)
          patch(state.entries.length > 0
            ? { loading: false, stale: true, failure: { message: message } }
            : { status: 'error', loading: false, failure: { message: message } })
          return
        }
        const indexes = Array.isArray(indexesAnswer.value) ? indexesAnswer.value : []
        if (indexes.length === 0) {
          patch({
            status: 'ready',
            loading: false,
            sources: [],
            entries: [],
            categories: [],
            truncated: false,
            stale: false,
            failure: null,
          })
          return
        }
        const targets = indexes.map(function (index) {
          const known = catalogs.get(index.url)
          return {
            index: index,
            skipped: selected !== null && known !== undefined && !known.has(selected),
          }
        })
        const sourcesState = targets.map(function (target) {
          return {
            url: target.index.url,
            title: target.index.title,
            error: target.index.error === undefined ? null : target.index.error,
            count: null,
            skipped: target.skipped,
            loading: !target.skipped,
          }
        })
        const copySources = function () {
          return sourcesState.map(function (source) { return Object.assign({}, source) })
        }
        const sortForPatch = function () {
          return JSON.stringify(serverSortOf(state.sort)) === JSON.stringify(serverSort) ? state.sort : activeSort
        }
        const groups = []
        let truncated = false
        let pending = 0
        for (let index = 0; index < sourcesState.length; index += 1) {
          if (!sourcesState[index].skipped) pending += 1
        }
        // Paint after every source instead of after all of them: the fast index
        // lists its rows while the slow one is still being read, and each paint
        // refreshes the persisted snapshot.
        const paint = function (done) {
          const entries = applySort(mergeListings(groups, labelTitleOf), sortForPatch())
          const categories = categoryList(entries, selected === null)
          patch({
            status: 'ready',
            loading: done ? false : pending > 0,
            stale: false,
            failure: null,
            sources: copySources(),
            entries: entries,
            categories: categories,
            sortKeys: sortKeyList(),
            truncated: truncated,
          })
          if (selected === null && text.trim() === '' && entries.length > 0) {
            rememberDefault(entries, sourcesState, categories, truncated)
          }
        }
        patch({ status: 'ready', loading: true, sources: copySources(), sortKeys: sortKeyList() })
        if (pending === 0) {
          paint(true)
        } else {
          const query = { sort: serverSort, offset: 0, limit: MARKET_LIMIT }
          if (text.trim() !== '') query.text = text.trim()
          if (selected !== null) query.category = selected
          if (refresh) query.refresh = true
          let finished = false
          const watchdog = globalThis.setTimeout(function () {
            if (disposed || finished || sequence !== current || !state.loading) return
            for (let index = 0; index < sourcesState.length; index += 1) {
              if (sourcesState[index].loading) {
                sourcesState[index].loading = false
                sourcesState[index].error = 'timeout'
                sourcesState[index].count = 0
              }
            }
            pending = 0
            patch({
              status: 'ready',
              loading: false,
              stale: false,
              sources: copySources(),
              failure: { message: 'timeout' },
            })
          }, MARKET_LOAD_TIMEOUT)
          await Promise.all(targets.map(async function (target, position) {
            if (target.skipped) return
            let answer
            try {
              answer = await withSourceTimeout(marketRemote.search(target.index.url, query), MARKET_SOURCE_TIMEOUT)
            } catch (error) {
              if (disposed || sequence !== current) return
              const failure = messageOf(error)
              sourcesState[position].loading = false
              sourcesState[position].error = failure === 'source-timeout' ? 'timeout' : failure
              sourcesState[position].count = 0
              pending -= 1
              paint(pending === 0)
              return
            }
            if (disposed || sequence !== current) return
            if (answer === null || typeof answer !== 'object' || answer.ok !== true) {
              const failure = answer !== null && typeof answer === 'object' ? answer.error : undefined
              sourcesState[position].loading = false
              sourcesState[position].error = failure === undefined ? '' : messageOf(failure)
              sourcesState[position].count = 0
              pending -= 1
              paint(pending === 0)
              return
            }
            const result = answer.value
            const entries = Array.isArray(result.entries) ? result.entries : []
            sourcesState[position].loading = false
            sourcesState[position].error = null
            sourcesState[position].count = entries.length
            if (result.title !== undefined) sourcesState[position].title = result.title
            if (result.nextOffset !== null && result.nextOffset !== undefined) truncated = true
            rememberCategories(target.index.url, result.metadata)
            groups.push({ source: { url: target.index.url, title: sourcesState[position].title }, entries: entries })
            pending -= 1
            paint(pending === 0)
          }))
          finished = true
          globalThis.clearTimeout(watchdog)
        }
        if (disposed || sequence !== current) return
        const entries = applySort(mergeListings(groups, labelTitleOf), sortForPatch())
        const categories = categoryList(entries, selected === null)
        queryCache.set(key, {
          at: Date.now(),
          entries: entries,
          sources: copySources(),
          categories: categories,
          sortKeys: sortKeyList(),
          truncated: truncated,
        })
        if (selected === null && text.trim() === '') rememberDefault(entries, sourcesState, categories, truncated)
        lastLoadAt = Date.now()
        patch({
          status: 'ready',
          loading: false,
          stale: false,
          failure: null,
          sources: copySources(),
          entries: entries,
          categories: categories,
          sortKeys: sortKeyList(),
          truncated: truncated,
        })
      }

      const load = async function (text, category, refresh, skipCache) {
        const key = cacheKey(text, category)
        if (!refresh && activeLoads.has(key)) return
        activeLoads.set(key, (activeLoads.get(key) || 0) + 1)
        try {
          await runLoad(text, category, refresh, skipCache)
        } finally {
          const running = (activeLoads.get(key) || 1) - 1
          if (running <= 0) activeLoads.delete(key)
          else activeLoads.set(key, running)
        }
      }

      const schedule = function (text, category, refresh, delay, skipCache) {
        if (disposed) return
        if (timer !== null) globalThis.clearTimeout(timer)
        timer = globalThis.setTimeout(function () {
          timer = null
          void load(text, category, refresh, skipCache)
        }, delay)
      }

      const hydrate = function () {
        if (hydrated) return
        hydrated = true
        const cached = readMarketCache()
        if (cached === null || cached.entries.length === 0) return
        patch({
          status: 'ready',
          loading: false,
          stale: true,
          failure: null,
          entries: cached.entries,
          sources: Array.isArray(cached.sources) ? cached.sources : [],
          categories: Array.isArray(cached.categories) ? cached.categories : [],
          truncated: cached.truncated === true,
          cachedAt: typeof cached.savedAt === 'number' ? cached.savedAt : 0,
          answered: '',
          answeredCategory: null,
        })
      }

      const refreshWhenIdle = function () {
        if (disposed) return
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
        if (state.status === 'idle' || state.loading) return
        if (Date.now() - lastLoadAt < MARKET_IDLE_REFRESH) return
        void load(state.text, state.category, false, true)
      }

      const onVisibility = function () {
        if (disposed) return
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
        if (state.status === 'idle' || state.loading) return
        if (Date.now() - lastLoadAt < MARKET_CACHE_TTL) return
        void load(state.text, state.category, false, true)
      }

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibility)
        idleTimer = globalThis.setInterval(refreshWhenIdle, 60000)
      }

      const currentLanguage = function () {
        try {
          const snapshot = ctx.locale.getSnapshot()
          if (snapshot !== null && snapshot !== undefined && typeof snapshot.active === 'string') return snapshot.active
        } catch (error) {
          // Fall back to the dictionary default.
        }
        return 'en'
      }

      /** Read one entry's long document; a failure never hides the entry's own facts. */
      const loadDetail = async function (target) {
        const key = target.url + '\u0000' + target.name + '\u0000' + (target.version === null ? '' : target.version)
        patch({ detail: { status: 'loading', markdown: '', origin: '', failure: '', message: '', key: key } })
        const remote = resolveMarketRemote(ctx)
        if (remote === null || remote === undefined) {
          patch({ detail: { status: 'error', markdown: '', origin: '', failure: 'unavailable', message: '', key: key } })
          return
        }
        let answer
        try {
          answer = await remote.readEntryDetail(target.url, target.name, target.version === null ? '' : target.version, currentLanguage(), {})
        } catch (error) {
          if (disposed || state.detail.key !== key) return
          patch({ detail: { status: 'error', markdown: '', origin: '', failure: 'other', message: messageOf(error), key: key } })
          return
        }
        if (disposed || state.detail.key !== key) return
        if (answer === null || typeof answer !== 'object' || answer.ok !== true) {
          const failure = answer !== null && typeof answer === 'object' ? answer.error : undefined
          patch({
            detail: {
              status: 'error',
              markdown: '',
              origin: '',
              failure: detailReasonOf(failure),
              message: failure === undefined ? '' : messageOf(failure),
              key: key,
            },
          })
          return
        }
        const value = answer.value
        if (value !== null && value !== undefined && value.status === 'found' && typeof value.markdown === 'string') {
          patch({
            detail: {
              status: 'ready',
              markdown: value.markdown,
              origin: typeof value.origin === 'string' ? value.origin : '',
              failure: '',
              message: '',
              key: key,
            },
          })
          return
        }
        patch({ detail: { status: 'ready', markdown: '', origin: 'none', failure: '', message: '', key: key } })
      }

      return {
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
        getSnapshot: function () { return state },
        activate: function () {
          markMarketUsed()
          if (state.status === 'idle' && !state.loading) {
            hydrate()
            schedule(state.text, null, false, 0)
            return
          }
          if (!state.loading && state.status === 'error') schedule(state.text, state.category, false, 0)
        },
        /** Boot-time warm-up: re-read the default browse only when this tab was used before and the cache is old. */
        /**
         * Read the default browse ahead of a visit.
         * @param force - true when another surface (the Plugins panel) opened; it
         *   skips the "used before" gate but still respects a fresh snapshot.
         */
        warmUp: function (force) {
          if (disposed) return
          if (!force && !marketUsedBefore()) return
          if (state.status !== 'idle' || state.loading) return
          const cached = readMarketCache()
          if (cached !== null && Date.now() - (typeof cached.savedAt === 'number' ? cached.savedAt : 0) < MARKET_CACHE_TTL) return
          void load('', null, false, true)
        },
        setText: function (value) {
          const text = typeof value === 'string' ? value : ''
          patch({ text: text, selected: null })
          schedule(text, state.category, false, MARKET_TEXT_DELAY)
        },
        /** Choose the merged order: relevance, index order, publish time, or an index sort key. */
        setSort: function (value) {
          const next = normalizeSort(value)
          const previous = state.sort
          if (sameSort(next, previous)) return
          const entries = state.entries
          patch({ sort: next })
          // A client-side order over the page already loaded needs no new request.
          if (JSON.stringify(serverSortOf(next)) === JSON.stringify(serverSortOf(previous)) && entries.length > 0) {
            patch({ entries: applySort(entries, next) })
            return
          }
          schedule(state.text, state.category, false, 0)
        },
        setCategory: function (value) {
          const category = typeof value === 'string' && value !== '' ? value : null
          if (category === state.category) return
          patch({ category: category, selected: null })
          schedule(state.text, category, false, 0)
        },
        /** Open one entry's page inside the tab. */
        openDetail: function (target) {
          if (target === null || target === undefined || typeof target.name !== 'string') return
          const url = typeof target.url === 'string' && target.url !== '' ? target.url : null
          const version = typeof target.version === 'string' && target.version !== '' ? target.version : null
          patch({ selected: { name: target.name, url: url, version: version } })
          if (url !== null) void loadDetail({ url: url, name: target.name, version: version })
        },
        closeDetail: function () {
          patch({ selected: null })
        },
        retryDetail: function () {
          const selected = state.selected
          if (selected === null || selected.url === null) return
          void loadDetail({ url: selected.url, name: selected.name, version: selected.version })
        },
        refresh: function () {
          schedule(state.text, state.category, true, 0)
        },
        /** A profile change (an install finished, a bundle was toggled) re-reads the sources. */
        invalidate: function () {
          if (state.status === 'idle' && !state.loading) return
          schedule(state.text, state.category, false, 400, true)
        },
        dispose: function () {
          disposed = true
          if (timer !== null) {
            globalThis.clearTimeout(timer)
            timer = null
          }
          if (idleTimer !== null) {
            globalThis.clearInterval(idleTimer)
            idleTimer = null
          }
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
          listeners.clear()
        },
      }
    }

    /** Inline Markdown: code, bold, and links; images keep only their alt text. */
    function inlineMarkdown(source) {
      const text = String(source).replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g
      const nodes = []
      let last = 0
      let index = 0
      let match
      while ((match = pattern.exec(text)) !== null) {
        if (match.index > last) nodes.push(text.slice(last, match.index))
        const token = match[0]
        if (token.charAt(0) === '`') {
          nodes.push(h('code', { key: 'c' + index, className: 'pidm-md-inline-code' }, token.slice(1, -1)))
        } else if (token.slice(0, 2) === '**') {
          nodes.push(h('strong', { key: 'b' + index }, token.slice(2, -2)))
        } else {
          const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
          nodes.push(h('a', {
            key: 'a' + index,
            className: 'pidm-md-link',
            href: link === null ? '#' : link[2],
            target: '_blank',
            rel: 'noreferrer noopener',
          }, link === null ? token : link[1]))
        }
        last = match.index + token.length
        index += 1
      }
      if (last < text.length) nodes.push(text.slice(last))
      return nodes
    }

    /** A deliberately small Markdown reader: headings, lists, quotes, fences, paragraphs. */
    function renderMarkdown(markdown) {
      const whole = String(markdown)
      const clipped = whole.length > 100000 ? whole.slice(0, 100000) + '\n\n…' : whole
      const lines = clipped.replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      let index = 0
      let key = 0
      const isList = function (line) { return /^\s*(?:[-*+]|\d+[.)])\s+/.test(line) }
      const isHeading = function (line) { return /^#{1,6}\s+/.test(line) }
      while (index < lines.length) {
        const line = lines[index]
        if (/^\s*$/.test(line)) {
          index += 1
          continue
        }
        if (/^\s*```/.test(line)) {
          const code = []
          index += 1
          while (index < lines.length && !/^\s*```/.test(lines[index])) {
            code.push(lines[index])
            index += 1
          }
          index += 1
          blocks.push(h('pre', { key: 'p' + key, className: 'pidm-md-code' }, code.join('\n')))
          key += 1
          continue
        }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading !== null) {
          blocks.push(h(heading[1].length <= 2 ? 'h3' : 'h4', { key: 'h' + key, className: 'pidm-md-h' }, inlineMarkdown(heading[2])))
          key += 1
          index += 1
          continue
        }
        if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
          blocks.push(h('hr', { key: 'r' + key, className: 'pidm-md-hr' }))
          key += 1
          index += 1
          continue
        }
        if (isList(line)) {
          const items = []
          while (index < lines.length && isList(lines[index])) {
            const item = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(lines[index])
            items.push(h('li', { key: 'i' + items.length }, inlineMarkdown(item === null ? '' : item[1])))
            index += 1
          }
          blocks.push(h('ul', { key: 'u' + key, className: 'pidm-md-list' }, items))
          key += 1
          continue
        }
        if (/^\s*>/.test(line)) {
          const quoted = []
          while (index < lines.length && /^\s*>/.test(lines[index])) {
            quoted.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { key: 'q' + key, className: 'pidm-md-quote' }, inlineMarkdown(quoted.join(' '))))
          key += 1
          continue
        }
        const paragraph = []
        while (index < lines.length && !/^\s*$/.test(lines[index]) && !/^\s*```/.test(lines[index])
          && !isHeading(lines[index]) && !isList(lines[index]) && !/^\s*>/.test(lines[index])) {
          paragraph.push(lines[index].trim())
          index += 1
        }
        if (paragraph.length === 0) {
          index += 1
        } else {
          blocks.push(h('p', { key: 't' + key, className: 'pidm-md-p' }, inlineMarkdown(paragraph.join(' '))))
          key += 1
        }
      }
      return h('div', { className: 'pidm-md' }, blocks)
    }

    /** Host detail-failure reasons mapped to the copy the built-in Discover uses. */
    const DETAIL_FAILURE_KEYS = {
      'too-large': 'marketDetailTooLarge',
      network: 'marketDetailNetwork',
      denied: 'marketDetailDenied',
      'git-unavailable': 'marketDetailGitUnavailable',
      invalid: 'marketDetailInvalid',
      other: 'marketDetailFailed',
      unavailable: 'marketUnavailable',
    }

    /** Publish time (Unix seconds) as a short local date. */
    function formatPublished(seconds) {
      if (typeof seconds !== 'number' || seconds <= 0) return ''
      try {
        return new Date(seconds * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
      } catch (error) {
        return ''
      }
    }

    /** Why a detail read failed, in the Host's own vocabulary. */
    function detailReasonOf(failure) {
      if (failure === null || failure === undefined || typeof failure !== 'object') return 'other'
      const details = failure.details
      const reason = details !== null && details !== undefined ? details.reason : null
      if (reason === 'too-large' || reason === 'network' || reason === 'denied'
        || reason === 'git-unavailable' || reason === 'invalid') return reason
      return 'other'
    }

    /** The aggregated discovery tab: search every source at once, install through the dock. */
    function AggregateTab(props) {
      const t = props.t
      const dock = props.dock
      const market = props.market
      const resolveText = props.resolveText
      const state = useSyncExternalStore(market.subscribe, market.getSnapshot)
      const dockState = useSyncExternalStore(dock.subscribe, dock.getSnapshot)
      const inputId = useId()
      const [allCategories, setAllCategories] = useState(false)

      useEffect(function () { market.activate() }, [market])

      const readText = function (value, fallback) {
        if (value === null || value === undefined) return fallback
        let resolved = ''
        try {
          resolved = typeof resolveText === 'function' ? resolveText(value) : ''
        } catch (error) {
          resolved = ''
        }
        if (typeof resolved === 'string' && resolved !== '') return resolved
        if (typeof value === 'string') return value !== '' ? value : fallback
        if (typeof value.en === 'string' && value.en !== '') return value.en
        return fallback
      }

      const titleOf = function (entry) {
        return readText(entry.title, entry.name)
      }

      const descriptionOf = function (entry) {
        return readText(entry.description, '')
      }

      const sourceName = function (url) {
        for (let index = 0; index < state.sources.length; index += 1) {
          if (state.sources[index].url === url) return readText(state.sources[index].title, url)
        }
        return url
      }

      const busy = dockState.requestId !== null && dockState.requestId !== undefined
      const installingName = busy && dockState.subject !== null && dockState.subject !== undefined
        ? dockState.subject.name
        : null

      const sourceTotal = state.sources.length
      const skippedSources = state.sources.filter(function (source) { return source.skipped === true }).length
      const pendingSources = state.sources.filter(function (source) { return source.loading === true }).length

      const sortOptions = [
        { value: 'relevance', label: text(t, 'marketSortRelevance') },
        { value: 'index', label: text(t, 'marketSortIndex') },
        { value: 'published', label: text(t, 'marketSortPublished') },
      ].concat(state.sortKeys.map(function (key) {
        return { value: 'key:' + key.id, label: readText(key.title, key.id) }
      }))
      const sortValue = state.sort.kind === 'key' ? 'key:' + state.sort.id : state.sort.kind
      const chooseSort = function (value) {
        if (value.slice(0, 4) === 'key:') {
          const id = value.slice(4)
          const known = state.sortKeys.filter(function (key) { return key.id === id })[0]
          market.setSort({ kind: 'key', id: id, direction: known !== undefined && known.order === 'asc' ? 'asc' : 'desc' })
          return
        }
        if (value === 'published') {
          market.setSort({ kind: 'published', direction: 'desc' })
          return
        }
        market.setSort({ kind: value })
      }
      const sortDirectional = state.sort.kind === 'published' || state.sort.kind === 'key'
      const toggleDirection = function () {
        const direction = state.sort.direction === 'asc' ? 'desc' : 'asc'
        if (state.sort.kind === 'key') market.setSort({ kind: 'key', id: state.sort.id, direction: direction })
        else if (state.sort.kind === 'published') market.setSort({ kind: 'published', direction: direction })
      }

      const toolbar = h('div', { className: 'pidm-toolbar' },
        h('input', {
          id: inputId,
          className: 'pid-input pidm-search',
          type: 'search',
          value: state.text,
          placeholder: text(t, 'marketSearchPlaceholder'),
          'aria-label': text(t, 'marketSearchPlaceholder'),
          spellCheck: false,
          autoComplete: 'off',
          onChange: function (event) { market.setText(event.currentTarget.value) },
        }),
        h('select', {
          className: 'pidm-select',
          'aria-label': text(t, 'marketSortLabel'),
          title: text(t, 'marketSortLabel'),
          value: sortValue,
          onChange: function (event) { chooseSort(event.currentTarget.value) },
        }, sortOptions.map(function (option) {
          return h('option', { key: option.value, value: option.value }, option.label)
        })),
        sortDirectional
          ? h('button', {
            type: 'button',
            className: 'pidm-dir',
            title: text(t, state.sort.direction === 'asc' ? 'marketSortDescending' : 'marketSortAscending'),
            'aria-label': text(t, state.sort.direction === 'asc' ? 'marketSortDescending' : 'marketSortAscending'),
            onClick: toggleDirection,
          }, state.sort.direction === 'asc' ? '↑' : '↓')
          : null,
        h('button', {
          type: 'button',
          className: 'pid-btn',
          disabled: state.loading,
          onClick: function () { market.refresh() },
        }, text(t, state.loading ? 'marketLoadingShort' : 'marketRefresh')),
      )

      const sourceRow = sourceTotal === 0 ? null : h('div', { className: 'pidm-sources' },
        h('span', { className: 'pidm-count' }, text(t, 'marketSourcesTitle')),
        state.sources.map(function (source) {
          const failed = source.error !== null && source.error !== undefined && source.error !== ''
          const skipped = source.skipped === true
          const pendingSource = source.loading === true
          return h('span', {
            key: source.url,
            className: 'pidm-chip',
            'data-tone': failed ? 'error' : skipped ? 'muted' : pendingSource ? 'loading' : 'ok',
            title: failed
              ? (source.error === 'timeout' ? text(t, 'marketSourceTimeout') : source.error)
              : skipped ? text(t, 'marketSourceSkipped') : source.url,
          },
            readText(source.title, source.url),
            pendingSource
              ? h('span', { className: 'pidm-chip-count' }, '…')
              : source.count === null || failed || skipped
                ? null
                : h('span', { className: 'pidm-chip-count' }, String(source.count)),
          )
        }),
      )

      const CATEGORY_VISIBLE = 12
      const visibleCategories = allCategories || state.categories.length <= CATEGORY_VISIBLE
        ? state.categories
        : state.categories.slice(0, CATEGORY_VISIBLE)
      const activeCategory = state.category === null
        ? null
        : state.categories.filter(function (category) { return category.id === state.category })[0] || null
      // Keep the selected category visible even when it sits past the first slice.
      const shownCategories = activeCategory !== null
        && !visibleCategories.some(function (category) { return category.id === activeCategory.id })
        ? visibleCategories.concat([activeCategory])
        : visibleCategories
      const categoryRow = state.categories.length === 0 ? null : h('div', { className: 'pidm-categories' },
        h('button', {
          key: '__all',
          type: 'button',
          className: 'pidm-cat',
          'data-active': state.category === null ? 'true' : 'false',
          onClick: function () { market.setCategory(null) },
        }, text(t, 'marketAllCategories')),
        shownCategories.map(function (category) {
          const active = state.category === category.id
          const showCount = state.category === null && typeof category.count === 'number' && category.count > 0
          return h('button', {
            key: category.id,
            type: 'button',
            className: 'pidm-cat',
            'data-active': active ? 'true' : 'false',
            title: category.sources.map(sourceName).join(' · '),
            onClick: function () { market.setCategory(category.id) },
          },
            readText(category.title, category.id),
            showCount ? h('span', { className: 'pidm-cat-count' }, String(category.count)) : null,
          )
        }),
        state.categories.length > CATEGORY_VISIBLE
          ? h('button', {
            key: '__more',
            type: 'button',
            className: 'pidm-cat',
            onClick: function () { setAllCategories(function (value) { return !value }) },
          }, allCategories
            ? text(t, 'marketCategoriesLess')
            : text(t, 'marketCategoriesMore', { count: state.categories.length - shownCategories.length }))
          : null,
      )

      const openDetail = function (entry) {
        market.openDetail({
          url: entry.detailUrl !== null && entry.detailUrl !== undefined ? entry.detailUrl : (entry.sources[0] || null),
          name: entry.name,
          version: entry.version,
        })
      }

      /** One entry's page: its facts, every listed version, and the long document. */
      const detailPanel = function () {
        const selected = state.selected
        const entry = state.entries.filter(function (item) { return item.name === selected.name })[0]
        const title = entry === undefined ? selected.name : titleOf(entry)
        const description = entry === undefined ? '' : descriptionOf(entry)
        const versions = entry !== undefined && Array.isArray(entry.versions) ? entry.versions : []
        const versionFacts = entry === undefined
          ? undefined
          : versions.filter(function (item) { return item.version === entry.version })[0] || versions[0]
        const status = entry === undefined ? 'not-installed' : installedStateOf(entry)
        const installed = status === 'installed' || status === 'update-available'
          || status === 'different-version' || status === 'provided'
        const instance = entry !== undefined && entry.installation !== null && entry.installation !== undefined
          ? entry.installation
          : null
        const installedVersion = instance !== null && typeof instance.installedVersion === 'string'
          ? instance.installedVersion
          : ''
        const installing = installingName !== null && installingName === selected.name
        const noVersion = entry === undefined || entry.spec === null || entry.spec === undefined
        const canInstall = entry !== undefined && !installed && !installing && !busy && !noVersion && entry.compatible
        const detail = state.detail
        const categoryTitle = entry === undefined || entry.category === null || entry.category === undefined
          ? null
          : state.categories.filter(function (category) { return category.id === entry.category })[0] || null

        const facts = []
        const fact = function (labelKey, value, code) {
          facts.push(h('div', { key: 'f' + String(facts.length), className: 'pidm-fact' },
            h('dt', null, text(t, labelKey)),
            h('dd', null, code === true ? h('code', null, value) : value)))
        }
        if (entry !== undefined) {
          if (typeof entry.author === 'string' && entry.author !== '') fact('marketFactAuthor', entry.author)
          if (typeof entry.homepage === 'string' && entry.homepage !== '') {
            fact('marketFactHomepage', h('a', {
              className: 'pidm-md-link', href: entry.homepage, target: '_blank', rel: 'noreferrer noopener',
            }, entry.homepage))
          }
          if (entry.repository !== null && entry.repository !== undefined
            && typeof entry.repository.url === 'string' && entry.repository.url !== '') {
            fact('marketFactSourceCode', h('a', {
              className: 'pidm-md-link', href: entry.repository.url, target: '_blank', rel: 'noreferrer noopener',
            }, entry.repository.url))
          }
          if (versionFacts !== undefined && versionFacts.source !== null && versionFacts.source !== undefined) {
            const source = versionFacts.source
            if (source.type === 'npm') {
              fact('marketFactPackage', entry.name + '@' + versionFacts.version, true)
              if (typeof source.registry === 'string' && source.registry !== '') fact('marketFactRegistry', source.registry, true)
            } else if (source.type === 'git') {
              if (typeof source.url === 'string' && source.url !== '') fact('marketFactRepository', source.url, true)
              if (typeof source.commit === 'string' && source.commit !== '') fact('marketFactCommit', source.commit, true)
              if (typeof source.path === 'string' && source.path !== '') fact('marketFactDirectory', source.path, true)
            }
          }
          if (versionFacts !== undefined && typeof versionFacts.publishedAt === 'number') {
            const published = formatPublished(versionFacts.publishedAt)
            if (published !== '') fact('marketFactPublished', published)
          }
          if (categoryTitle !== null) fact('marketFactCategory', readText(categoryTitle.title, categoryTitle.id))
          if (Array.isArray(entry.labels) && entry.labels.length > 0) {
            fact('marketFactLabels', h('span', { className: 'pidm-fact-tags' }, entry.labels.map(function (label) {
              return h('span', { key: label.id, className: 'pidm-tag' }, readText(label.title, label.id))
            })))
          }
          if (selected.url !== null) fact('marketFactIndex', sourceName(selected.url))
        }

        const primary = installing
          ? h('button', { type: 'button', className: 'pid-btn', disabled: true }, text(t, 'marketInstallingShort'))
          : installed
            ? h('button', {
              type: 'button',
              className: 'pid-btn',
              onClick: function () { if (typeof props.openPackage === 'function') props.openPackage(selected.name) },
            }, text(t, 'marketOpen'))
            : h('button', {
              type: 'button',
              className: 'pid-btn pid-btn-primary',
              disabled: !canInstall,
              title: noVersion
                ? text(t, 'marketNoVersion')
                : entry.compatible ? (busy ? text(t, 'marketWaiting') : undefined) : text(t, 'marketIncompatible'),
              onClick: function () {
                if (!canInstall) return
                dock.install({
                  name: entry.name,
                  title: title,
                  version: entry.version,
                  spec: entry.spec,
                  registry: entry.registry === null ? undefined : entry.registry,
                })
              },
            }, text(t, noVersion ? 'marketNoVersionShort' : 'marketInstall'))

        const versionRows = versions.slice(0, 20).map(function (version) {
          const published = formatPublished(version.publishedAt)
          const tags = []
          if (version.recommended) {
            tags.push(h('span', { key: 'r', className: 'pidm-tag', 'data-tone': 'brand' }, text(t, 'marketVersionRecommended')))
          }
          if (version.prerelease) {
            tags.push(h('span', { key: 'p', className: 'pidm-tag' }, text(t, 'marketVersionPrerelease')))
          }
          if (!version.compatible) {
            tags.push(h('span', { key: 'c', className: 'pidm-tag', 'data-tone': 'error' }, text(t, 'marketVersionIncompatible')))
          }
          if (installedVersion !== '' && installedVersion === version.version) {
            tags.push(h('span', { key: 'i', className: 'pidm-tag', 'data-tone': 'done' }, text(t, 'marketVersionInstalled')))
          }
          return h('li', { key: version.version, className: 'pidm-version-row' },
            h('div', { className: 'pidm-version-main' },
              h('div', { className: 'pidm-version-line' },
                h('span', { className: 'pidm-version-name' }, 'v' + version.version),
                tags,
              ),
              published === '' ? null : h('span', { className: 'pidm-version-date' }, published),
            ),
            h('button', {
              type: 'button',
              className: 'pidm-mini-btn',
              disabled: busy || !version.compatible || typeof version.spec !== 'string' || version.spec === '',
              onClick: function () {
                dock.install({
                  name: entry.name,
                  title: title,
                  version: version.version,
                  spec: version.spec,
                  registry: version.registry === null ? undefined : version.registry,
                })
              },
            }, text(t, 'marketInstallVersion')),
          )
        })

        return h('div', { className: 'pidm-detail' },
          h('div', { className: 'pidm-detail-bar' },
            h('button', {
              type: 'button',
              className: 'pidm-back',
              onClick: function () { market.closeDetail() },
            }, text(t, 'marketBack')),
          ),
          h('div', { className: 'pidm-detail-head' },
            h('span', { className: 'pidm-icon', 'aria-hidden': true },
              entry !== undefined && typeof entry.icon === 'string' && entry.icon !== ''
                ? h('img', { src: entry.icon, alt: '', loading: 'lazy' })
                : h(Glyph, { size: 20 }),
            ),
            h('div', { className: 'pidm-detail-titles' },
              h('h2', { className: 'pidm-detail-title' }, title),
              h('span', { className: 'pidm-pkg' }, selected.name),
            ),
            h('div', { className: 'pidm-end' }, primary),
          ),
          entry !== undefined && entry.sources.length > 0
            ? h('div', { className: 'pidm-sources' },
              h('span', { className: 'pidm-count' }, text(t, 'marketSourcesTitle')),
              entry.sources.map(function (url) {
                return h('span', { key: url, className: 'pidm-chip', title: url }, sourceName(url))
              }))
            : null,
          description === '' ? null : h('p', { className: 'pidm-detail-desc' }, description),
          versionRows.length > 0
            ? h('div', { className: 'pidm-detail-section' },
              h('h3', { className: 'pidm-detail-sub' }, text(t, 'marketVersions')),
              h('ul', { className: 'pidm-version-list' }, versionRows),
              versions.length > 20
                ? h('p', { className: 'pidm-note' }, text(t, 'marketMoreVersions', { count: versions.length - 20 }))
                : null,
            )
            : null,
          facts.length > 0
            ? h('div', { className: 'pidm-detail-section' },
              h('h3', { className: 'pidm-detail-sub' }, text(t, 'marketSourceSection')),
              h('dl', { className: 'pidm-facts' }, facts),
            )
            : null,
          h('div', { className: 'pidm-detail-section' },
            h('h3', { className: 'pidm-detail-sub' }, text(t, 'marketAbout')),
            detail.status === 'loading'
              ? h('p', { className: 'pidm-note', role: 'status' }, text(t, 'marketDetailLoading'))
              : detail.status === 'error'
                ? h('div', { className: 'pidm-detail-failure' },
                  h('span', { className: 'pidm-dot', 'data-tone': 'error', 'aria-hidden': 'true' }),
                  h('span', {
                    className: 'pidm-detail-failure-text',
                    role: 'alert',
                    title: detail.message === '' ? undefined : detail.message,
                  }, text(t, DETAIL_FAILURE_KEYS[detail.failure] || 'marketDetailFailed')),
                  h('button', {
                    type: 'button',
                    className: 'pidm-mini-btn',
                    onClick: function () { market.retryDetail() },
                  }, text(t, 'marketRetry')),
                )
                : detail.status === 'ready' && detail.markdown !== ''
                  ? renderMarkdown(detail.markdown)
                  : h('p', { className: 'pidm-note' }, text(t, 'marketDetailNone')),
          ),
        )
      }

      const body = function () {
        if (state.status === 'error') {
          const unavailable = state.failure !== null && state.failure !== undefined && state.failure.unavailable === true
          return h('div', { className: 'pidm-empty' },
            h('p', { className: 'pidm-error', role: 'alert' },
              unavailable
                ? text(t, 'marketUnavailable')
                : text(t, 'marketFailure', { reason: state.failure === null ? '' : state.failure.message })),
            h('button', {
              type: 'button',
              className: 'pid-btn',
              disabled: state.loading,
              onClick: function () { market.refresh() },
            }, text(t, 'marketRefresh')),
          )
        }
        if (state.status === 'idle' || (state.loading && state.entries.length === 0)) {
          // The first cold read of a large index takes a while: show the shape of
          // the list and fill it as each source answers.
          return h('div', { className: 'pidm-loading' },
            h('p', { className: 'pidm-note', role: 'status' }, text(t, 'marketLoading')),
            h('div', { className: 'pidm-skeleton', 'aria-hidden': 'true' },
              [0, 1, 2, 3, 4, 5].map(function (index) {
                return h('div', { key: index, className: 'pidm-skel-row' },
                  h('span', { className: 'pidm-skel-icon' }),
                  h('span', { className: 'pidm-skel-main' },
                    h('span', { className: 'pidm-skel-line' }),
                    h('span', { className: 'pidm-skel-line pidm-skel-short' }),
                  ),
                )
              }),
            ),
          )
        }
        if (sourceTotal === 0) {
          return h('div', { className: 'pidm-empty' },
            h('span', null, text(t, 'marketNoSources')),
          )
        }
        if (state.entries.length === 0) {
          const allFailed = state.sources.every(function (source) {
            return source.error !== null && source.error !== undefined && source.error !== ''
          })
          return h('div', { className: 'pidm-empty' },
            h('span', null, allFailed ? text(t, 'marketAllSourcesFailed') : text(t, 'marketNoResults')),
          )
        }
        return h('ul', { className: 'pidm-cards' }, state.entries.map(function (entry) {
          const title = titleOf(entry)
          const description = descriptionOf(entry)
          const status = installedStateOf(entry)
          const installed = status === 'installed' || status === 'update-available'
            || status === 'different-version' || status === 'provided'
          const installation = entry.installation !== null && entry.installation !== undefined
            ? entry.installation
            : null
          const installedVersion = installation !== null && typeof installation.installedVersion === 'string'
            ? installation.installedVersion
            : ''
          const installing = installingName !== null && installingName === entry.name
          const waiting = busy && !installing
          const noVersion = entry.spec === null || entry.spec === undefined
          const canInstall = !installed && !installing && !waiting && !noVersion && entry.compatible
          const versionLabel = installed
            ? (installedVersion !== '' ? 'v' + installedVersion : null)
            : (entry.version === null ? null : 'v' + entry.version)
          const sourceLabel = entry.sources.length > 1
            ? text(t, 'marketSourceCount', { count: entry.sources.length })
            : null
          const categoryTitle = entry.category === null || entry.category === undefined
            ? null
            : state.categories.filter(function (category) { return category.id === entry.category })[0]
          const tags = []
          if (versionLabel !== null) tags.push(h('span', { key: 'v', className: 'pidm-tag' }, versionLabel))
          if (status === 'update-available' && entry.version !== null) {
            tags.push(h('span', { key: 'n', className: 'pidm-tag', 'data-tone': 'warn' }, text(t, 'marketUpdateTo', { version: entry.version })))
          }
          if (categoryTitle !== undefined && categoryTitle !== null && state.category === null) {
            tags.push(h('span', { key: 'cat', className: 'pidm-tag' }, readText(categoryTitle.title, categoryTitle.id)))
          }
          if (sourceLabel !== null) {
            tags.push(h('span', {
              key: 's',
              className: 'pidm-tag',
              'data-tone': 'brand',
              title: entry.sources.map(sourceName).join(' · '),
            }, sourceLabel))
          }
          if (installing) tags.push(h('span', { key: 'i', className: 'pidm-tag', 'data-tone': 'brand' }, text(t, 'marketInstalling')))
          else if (status === 'installed') tags.push(h('span', { key: 'i', className: 'pidm-tag', 'data-tone': 'done' }, text(t, 'marketInstalled')))
          else if (status === 'provided') tags.push(h('span', { key: 'i', className: 'pidm-tag' }, text(t, 'marketProvided')))
          if (!entry.compatible) tags.push(h('span', { key: 'c', className: 'pidm-tag', 'data-tone': 'error' }, text(t, 'marketIncompatible')))
          const action = installing
            ? h('button', { type: 'button', className: 'pid-btn', disabled: true }, text(t, 'marketInstallingShort'))
            : installed
              ? h('button', {
                type: 'button',
                className: 'pid-btn',
                title: text(t, 'marketInstalledHint'),
                onClick: function () { if (typeof props.openPackage === 'function') props.openPackage(entry.name) },
              }, text(t, 'marketOpen'))
              : h('button', {
                type: 'button',
                className: 'pid-btn pid-btn-primary',
                disabled: !canInstall,
                title: noVersion
                  ? text(t, 'marketNoVersion')
                  : entry.compatible ? (waiting ? text(t, 'marketWaiting') : undefined) : text(t, 'marketIncompatible'),
                onClick: function () {
                  if (!canInstall) return
                  dock.install({
                    name: entry.name,
                    title: title,
                    version: entry.version,
                    spec: entry.spec,
                    registry: entry.registry === null ? undefined : entry.registry,
                  })
                },
              }, text(t, noVersion ? 'marketNoVersionShort' : 'marketInstall'))
          return h('li', { key: entry.name, className: 'pidm-card' },
            h('span', { className: 'pidm-icon', 'aria-hidden': true },
              typeof entry.icon === 'string' && entry.icon !== ''
                ? h('img', { src: entry.icon, alt: '', loading: 'lazy' })
                : h(Glyph, { size: 20 }),
            ),
            h('div', { className: 'pidm-main' },
              h('div', { className: 'pidm-title-row' },
                h('button', {
                  type: 'button',
                  className: 'pidm-open',
                  title: text(t, 'marketOpenDetail'),
                  onClick: function () { openDetail(entry) },
                }, title),
                h('span', { className: 'pidm-pkg' }, entry.name),
              ),
              description === '' ? null : h('p', { className: 'pidm-desc', title: description }, description),
              tags.length === 0 ? null : h('div', { className: 'pidm-tags' }, tags),
            ),
            h('div', { className: 'pidm-end' }, action),
          )
        }))
      }

      return h('section', { className: 'pidm-section' },
        h('style', null, CSS),
        state.selected !== null
          ? detailPanel()
          : h(React.Fragment, null,
            h('div', { className: 'pidm-intro' },
              h('p', { className: 'pidm-note' }, text(t, 'marketIntro')),
            ),
            toolbar,
            sourceRow,
            categoryRow,
            state.stale && state.loading
              ? h('p', { className: 'pidm-note' }, text(t, 'marketStale'))
              : null,
            state.loading && state.entries.length > 0 && pendingSources > 0
              ? h('p', { className: 'pidm-note', role: 'status' }, text(t, 'marketReadingMore', { count: pendingSources }))
              : null,
            state.failure !== null && state.failure !== undefined && state.status === 'ready' && state.failure.unavailable !== true
              ? h('p', { className: 'pidm-error', role: 'alert' },
                text(t, 'marketFailure', { reason: state.failure.message }))
              : null,
            skippedSources > 0
              ? h('p', { className: 'pidm-note' }, text(t, 'marketCategorySkipped', { count: skippedSources }))
              : null,
            state.truncated && state.entries.length > 0 && state.text.trim() !== ''
              ? h('p', { className: 'pidm-note' }, text(t, 'marketTruncated', { limit: MARKET_LIMIT }))
              : null,
            body(),
          ),
      )
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.pluginManager', 'remote.pluginMarket'],
      apply(ctx) {
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'market-hub: dictionaries')

        const t = ctx.locale.bind(NS)
        const dock = createDock(ctx)
        ctx.effect(function () {
          return function () { dock.dispose() }
        }, 'market-hub: controller')

        ctx.effect(function () {
          const offLog = ctx.remote.$on('plugin-manager/install-log', function (chunk) { dock.observeLog(chunk) })
          const offState = ctx.remote.$on('plugin-manager/install-state', function (progress) { dock.observeState(progress) })
          return function () {
            offLog()
            offState()
          }
        }, 'market-hub: install events')

        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'market-hub.dock',
            order: -10,
            locale: NS,
            inject: function () { return { dock: dock } },
          }, InstallDock)
        })

        ctx.slots.inject('plugins.add.actions', function () {
          return ctx.slots.register({
            name: 'plugins.add.actions',
            id: 'market-hub.menu',
            order: 100,
            locale: NS,
            inject: function () { return { dock: dock } },
          }, OpenFromMenu)
        })

        ctx.slots.inject('sidebar.footer.action', function () {
          return ctx.slots.register({
            name: 'sidebar.footer.action',
            id: 'market-hub.launcher',
            order: 100,
            locale: NS,
            inject: function () { return { dock: dock } },
          }, SidebarLauncher)
        })

        // The aggregated discovery tab: every configured index in one list, each
        // install handed to the floating dock instead of the page's dialog.
        const market = createMarket(ctx)
        ctx.effect(function () {
          return function () { market.dispose() }
        }, 'market-hub: market')
        // Idle warm-up: only for people who used the tab before, and only when
        // the persisted snapshot is older than its freshness window.
        ctx.effect(function () {
          const warm = globalThis.setTimeout(function () { market.warmUp() }, MARKET_WARM_DELAY)
          return function () { globalThis.clearTimeout(warm) }
        }, 'market-hub: market warm-up')
        // Opening the Plugins page warms the sources too: the aggregated tab lives
        // there, so its first paint is already served by a warm cache.
        let layout
        try {
          layout = typeof ctx.get === 'function' ? ctx.get('layout') : undefined
        } catch (error) {
          layout = undefined
        }
        const panelInfo = layout === null || layout === undefined ? undefined : layout.panelInfo
        if (panelInfo !== null && panelInfo !== undefined
          && typeof panelInfo.getSnapshot === 'function' && typeof panelInfo.subscribe === 'function') {
          ctx.effect(function () {
            const onPanel = function () {
              try {
                const snapshot = panelInfo.getSnapshot()
                if (snapshot !== null && snapshot !== undefined && snapshot.activePanelId === 'plugins') market.warmUp(true)
              } catch (error) {
                // Panel geometry is a convenience; warming is skipped when it is unavailable.
              }
            }
            onPanel()
            return panelInfo.subscribe(onPanel)
          }, 'market-hub: market warm on the plugins panel')
        }
        ctx.effect(function () {
          const offProfile = ctx.remote.$on('plugin-manager/changed', function () { market.invalidate() })
          const offSources = ctx.remote.$on('plugin-market/changed', function () { market.invalidate() })
          return function () {
            offProfile()
            offSources()
          }
        }, 'market-hub: market invalidation')
        ctx.slots.inject('plugins.tab', function () {
          return ctx.slots.register({
            name: 'plugins.tab',
            id: 'market-hub.market',
            order: 5,
            label: function () { return t('tabTitle') },
            locale: NS,
            inject: function () {
              return {
                market: market,
                dock: dock,
                resolveText: function (value) { return ctx.locale.resolveText(value) },
              }
            },
          }, AggregateTab)
        })
      },
    }
  },
})
