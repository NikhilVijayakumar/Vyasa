import React from 'react';
import { createRoot } from 'react-dom/client';
import { AppStateProvider } from '@nikhilvijayakumar/astra';
import { ThemeProvider, LanguageProvider, lightTheme, darkTheme, LoadingState, ErrorState, EmptyState } from '@nikhilvijayakumar/prati';
import { Desktop } from './desktop';

const translations = { en: {
  'app.title': 'Vyasa', 'app.tagline': 'Workspace intelligence',
  'nav.workspaces': 'Workspaces', 'nav.work': 'Work', 'nav.apps': 'Apps', 'nav.analysis': 'Analysis', 'nav.usage': 'Usage analysis', 'nav.technologies': 'Technologies', 'nav.spec': 'Spec-driven', 'nav.tokens': 'Token usage', 'nav.settings': 'Settings',
  'analysis.usageTitle': 'Usage analysis', 'analysis.refresh': 'Refresh usage', 'analysis.refreshing': 'Reading agent logs…', 'analysis.refreshed': 'Last refreshed', 'analysis.neverRefreshed': 'Usage has not been read yet.',
  'analysis.neverRefreshedHelp': 'Usage has not been read yet. Refresh reads the local logs of Claude Code, Codex and OpenCode.', 'analysis.costNote': 'Cost is an estimate, not billing.',
  'analysis.unsupported': 'This backend does not provide usage analysis. Update the Vyasa backend.', 'analysis.noMatch': 'No usage matches these filters.', 'analysis.first200': 'Showing the first 200 rows.',
  'analysis.filters': 'Filters', 'analysis.apply': 'Apply', 'analysis.save': 'Save', 'analysis.clear': 'Clear', 'analysis.saved': 'Saved on this machine', 'analysis.saveFailed': 'Could not save the filters on this machine.', 'analysis.back': 'Back',
  'analysis.range': 'Date range', 'analysis.range.7': '7 days', 'analysis.range.30': '30 days', 'analysis.range.90': '90 days', 'analysis.range.all': 'All time', 'analysis.from': 'From', 'analysis.to': 'To',
  'analysis.tab.overview': 'Overview', 'analysis.tab.repo': 'By repo', 'analysis.tab.agent': 'By agent', 'analysis.tab.model': 'By model', 'analysis.tab.time': 'By time', 'analysis.tab.workspace': 'By workspace',
  'analysis.status.no_data': 'no data', 'analysis.status.unavailable': 'not available', 'analysis.repos': 'Repositories', 'analysis.dailyTokens': 'Tokens per day', 'analysis.topRepos': 'Tokens by repository',
  'analysis.agentShare': 'Tokens by agent', 'analysis.byModel': 'Tokens by model', 'analysis.byWorkspace': 'Tokens by workspace',
  'usage.total': 'Total tokens', 'usage.input': 'Input', 'usage.output': 'Output', 'usage.cacheRead': 'Cache read', 'usage.cacheWrite': 'Cache write', 'usage.sessions': 'Sessions', 'usage.cost': 'Est. cost', 'usage.lastUsed': 'Last used',
  'usage.unpriced': 'unpriced', 'usage.agent': 'Agent', 'usage.model': 'Model', 'usage.repo': 'Repository', 'usage.day': 'Day', 'usage.workspace': 'Workspace',
  'analysis.title': 'Repository analysis', 'analysis.caption': 'Explore repository activity across workspaces and technologies.',
  'analysis.sort': 'Sort by', 'analysis.sortName': 'Project name', 'analysis.sortWorkspace': 'Workspace', 'analysis.sortTechnology': 'Technology', 'analysis.sortBoth': 'Workspace, then technology',
  'projects.title': 'Explore projects', 'projects.caption': 'Find projects and understand the evidence behind them.',
  'projects.search': 'Search projects', 'projects.technology': 'Technology', 'projects.allTechnologies': 'All technologies', 'projects.apply': 'Search',
  'projects.empty': 'No projects match this query.', 'projects.more': 'Load more',
  'project.choose': 'Select a project to see its indexed details.', 'project.evidence': 'Project evidence',
  'project.observations': 'Indexed observations', 'project.report': 'Project report', 'project.dependencies': 'Dependencies', 'project.details': 'Project details',
  'project.overview': 'Overview', 'project.profile': 'Profile', 'project.context': 'Profile context', 'project.review': 'Review candidates',
  'project.contextDescription': 'Indexed evidence and guidance for an external coding agent. Review findings before taking action.',
  'project.metadata': 'Repository observations', 'project.name': 'Name', 'project.scope': 'Scope', 'project.source': 'Source',
  'project.resolution': 'Resolution', 'project.constraint': 'Constraint', 'project.coverage': 'Coverage',
  'index.status': 'Index status', 'index.refresh': 'Scan workspaces', 'index.confirm': 'Choose the workspace scope to scan.',
  'index.scan': 'Run scan', 'index.cancel': 'Cancel', 'index.stop': 'Stop scan', 'index.running': 'Scanning configured workspaces…',
  'index.completed': 'Scan finished', 'index.partial': 'Scan completed with warnings',
  'index.failed': 'Scan failed', 'project.scan': 'Scan project', 'project.scanConfirm': 'Scan the indexed checkouts for this project?',
  'project.scanning': 'Scanning project…', 'project.scanOutcomes': 'Checkout outcomes',
  'settings.title': 'Backend connection', 'settings.version': 'Backend version',
  'settings.description': 'Where the Vyasa backend is. It is found automatically from the install folder; choose another CLI here to override it. Its data folder next to the CLI holds the local index.',
  'settings.cliPath': 'Vyasa CLI', 'settings.choose': 'Choose CLI', 'settings.auto': 'Use automatic', 'settings.connected': 'Backend', 'settings.notFound': 'No backend found',
  'settings.source.installed': 'found automatically in the install folder', 'settings.source.environment': 'found automatically (development build)',
  'settings.source.chosen': 'chosen by you', 'settings.source.none': 'nothing found: choose the CLI',
  'settings.uiVersion': 'UI version', 'settings.pending': 'Not available',
  'nav.workspaces.title': 'Workspaces', 'nav.workspaces.about': 'The folders Vyasa looks in for projects. Add a folder, scan it, then open a project.',
  'nav.work.title': 'Work', 'nav.work.about': 'Everything that is running: your coding agents and your apps, one tab each. Start an agent from a project in Workspaces, and an app from Apps.',
  'nav.apps.title': 'Apps', 'nav.apps.about': 'Programs you run from a command line, such as ComfyUI, an audio server or your own apps. Register each once, then start it here: it opens in its own tab in Work.',
  'apps.add': 'Add app', 'apps.save': 'Save', 'apps.edit': 'Edit', 'apps.remove': 'Remove', 'apps.start': 'Start', 'apps.stop': 'Stop', 'apps.restart': 'Restart',
  'apps.running': 'Running', 'apps.stopped': 'Stopped', 'apps.missing': 'Missing',
  'apps.none': 'No apps yet. Press Add app, give it a name, choose its folder and its executable (.exe, .cmd or .bat).',
  'apps.help': 'The app starts in its folder and opens in its own tab in Work, labelled with this name.',
  'apps.name': 'Name', 'apps.folder': 'App folder', 'apps.executable': 'Executable', 'apps.executableHelp': 'A file name inside the folder, or a full path.',
  'apps.args': 'Arguments (optional)', 'apps.argsHelp': 'For example: --port 8188. Use double quotes around a value with spaces.',
  'nav.technologies.title': 'Technologies', 'nav.technologies.about': 'Find projects by the technology they use, across all workspaces.',
  'nav.spec.title': 'Spec-driven projects', 'nav.spec.about': 'Projects that use OpenSpec (they have an openspec folder).',
  'nav.tokens.title': 'Token usage', 'nav.tokens.about': 'How many tokens coding agents used per project.',
  'tokens.none': 'Token usage is not available yet: the backend does not collect it. Nothing is shown rather than invented numbers.',
  'projects.noData': 'No data yet.',
  'spec.empty': 'No spec-driven projects found. Scan a workspace first.',
  'index.none': 'Nothing is indexed yet. Add a workspace under Workspaces, then press Scan.',
  'workspace.none': 'No workspace yet. Press Add workspace and choose a folder that holds your projects.',
  'workspace.scanAll': 'Scan all workspaces', 'workspace.open': 'Open →', 'workspace.back': '← All workspaces', 'workspace.projects': 'Projects',
  'workspace.addHelp': 'Give the workspace a name and choose the folder that holds your projects. Vyasa only reads it.',
  'workspace.nameOptional': 'Optional. Shown on the card instead of the folder name.', 'workspace.pathLabel': 'Folder path', 'workspace.browse': 'Browse…',
  'origin.label': 'Origin', 'origin.all': 'All origins',
  'code.label': 'Source code', 'code.all': 'Any', 'code.yes': 'Has source code', 'code.no': 'No source code (empty folder)',
  'docs.label': 'Documentation', 'docs.all': 'Any', 'docs.yes': 'Has documentation', 'docs.no': 'No documentation',
  'workspace.scanThis': 'Scan this workspace', 'workspace.projectsHint': 'Search and filter the projects in this workspace. Select one to see its details and open it in a coding agent.',
  'common.retry': 'Retry', 'common.close': 'Close', 'common.loading': 'Loading…', 'common.error': 'Unable to load data',
  'common.unknown': 'Unknown', 'common.back': 'Back', 'common.unavailable': 'Not available',
  'technology.help': 'Choose a supported technology to find matching projects across workspaces.',
  'workspace.help': 'Choose all workspaces or one configured root.', 'workspace.select': 'Workspace', 'workspace.all': 'All workspaces',
  'workspace.nameAction': 'Name workspace', 'workspace.nameTitle': 'Name workspace', 'workspace.nameLabel': 'Workspace name',
  'workspace.nameHelp': 'Names are stored locally. The workspace root remains unchanged.', 'workspace.save': 'Save name',
  'workspace.add': 'Add workspace', 'activity.label': 'Activity', 'activity.all': 'All activity', 'activity.active': 'Active', 'activity.inactive': 'Inactive', 'activity.unknown': 'Not marked', 'activity.markActive': 'Mark active', 'activity.markInactive': 'Mark inactive', 'activity.unsupported': 'Update the Vyasa backend to manage repository activity and workspaces.',
  'report.empty': 'No report information is available.', 'data.source': 'Backend response',
  'scan.unsupported': 'Project-specific scanning is unavailable with the selected backend.',
  'analysis.external': 'Deeper analysis is performed in an external coding agent; refresh the index after its work is complete.'
} };
function App(): React.JSX.Element {
  return <ThemeProvider lightTheme={lightTheme} darkTheme={darkTheme}>
    <LanguageProvider translations={translations} availableLanguages={[{ code: 'en', label: 'English' }]} defaultLanguage="en">
      <AppStateProvider value={{ Loading: LoadingState, Error: ({ message }) => <ErrorState message={message} />, Empty: EmptyState }}>
        <Desktop />
      </AppStateProvider>
    </LanguageProvider>
  </ThemeProvider>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
