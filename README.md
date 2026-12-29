# make-dev-fast

通过本工具，让开发变得又快又方便，提供了很多开发时常用的命令，包括项目初始化脚手架、 git 相关操作优化、本地服务器、获取系统负载信息、快捷的文件上传等等。

[![npm](https://img.shields.io/npm/v/make-dev-fast.svg?style=flat)](https://www.npmjs.org/package/make-dev-fast)
<br />

## Usage
### 安装
```shell
$ npm i make-dev-fast -g

$ dev -h
```


### check 命令：检查 Node.js 版本

在项目根目录运行 `dev check`，查看当前 Node.js 版本是否符合 `package.json` 中的 `engines.node`。如果 `dependencies` 或 `devDependencies` 中声明了 `node-sass`，还会按 [node-sass 官方兼容表](https://github.com/sass/node-sass#node-version-support-policy) 检查版本。

例如，项目要求 Node.js `16.x` 并声明了 `node-sass` 的 `^6.0.0` 版本，使用 Node.js 18.20.8 且尚未安装依赖时会看到以下提示。

```shell
$ dev check
Node.js v18.20.8
[error] engines.node 16.x
[error] node-sass ^6.0.0 (declared only), Node.js 18 requires >=8
```

检查优先使用本地 `node_modules` 中已安装的版本。未安装时只检查声明范围，若仅部分版本兼容，会显示 `[warn]`，安装依赖后可再次检查。命令不会安装依赖或修改项目文件。

发现不兼容、当前 Node.js 版本不在兼容表中或配置无法读取时，命令返回退出码 `1`。其余情况返回 `0`，包括只有警告或未声明版本要求的情况。

### Git 操作命令

#### ps/push 命令：Git 提交代码

包含如下功能：
+ 分支检测：在提交代码时，会检测当前提交的分支是否为 `master` 或 `main`，如果是，会提示二次确认，避免错误提交代码。
+ `.gitignore` 检测：在提交代码时，会检测是否对 `node_modules` 等配置了 `.gitignore`，避免错误提交代码。
+ 自动 add 和 commit 信息辅助：在提交代码时，会在命令行中出现 `feat`、`fix`、`chore`、 `test` 等提交信息格式化前缀，帮助你编写更好的提交信息。
+ 计算代码变更数量：计算本次提交新增、减少了多少行代码，并会根据不同的语言类型分类计算，

```shell
$ dev ps
# 或
$ dev push
```

额外支持 `--no-verify`（或 `--pass`）来跳过 pre commit check。
另外，在 git commit 的时候，会自动在本地目录记录当前仓库新增、删除了多少行代码，便于统计，可以使用 `dev info` 查看相关代码变更数量信息。

#### co/checkout 命令：辅助变更分支

包含如下功能：
+ 分支搜索：执行 `dev co` 的时候，会出现一个可以输入检索的选择列表，通过输入和键盘上下键，高效的选择要切换的分支
+ 创建分支：执行 `dev co xxx` 的时候，如果 xxx 分支不存在，会自动创建 xxx 分支，并切换到 xxx 分支

```shell
$ dev co
# 或
$ dev checkout
```

#### clone 命令：辅助克隆 git 仓库

包含如下功能：
+ 自动格式化：支持 git@xxx.com、https://xxx.com/xxx 等等多种格式的地址，甚至是仓库中的一个文件的访问地址（如：`https://github.com/echosoar/make-dev-fast/blob/master/packages/dev/README.md`），都能自动格式化成可以 clone 的仓库地址
+ 自动切换分支：当 clone 的地址，存在分支相关的内容时，会在 clone 完成后，自动切换到对应的分支，如 `https://github.com/echosoar/make-dev-fast/blob/v0.2.11/packages/dev/README.md`，会在 clone 之后，切换到 `v0.2.11` 分支
+ 自动安装依赖：当 clone 完成后，对支持的仓库类型，会输入是否自动安装依赖确认，确认后会自动安装仓库的依赖，如匹配到 node.js 项目，可以自动选择 `npm`、`yarn` 或 `pnpm` 等进行依赖安装。

```shell
$ dev clone https://github.com/echosoar/make-dev-fast
```

#### git 命令：输出当前的 git 相关信息

包含如下信息：
+ name：对当前仓库进行操作的 git 用户名。
+ email：对当前仓库进行操作的 git 用户 email。
+ remoteUrl：远程仓库 http 协议地址，如："https://github.com/echosoar/make-dev-fast
+ remoteGitUrl：远程仓库 git 协议地址，如：git@github.com:echosoar/make-dev-fast.git
+ remoteName：远程仓库 git 地址名，如 origin，
+ currenBranch：当前分支名，如 master
* lastCommitId：本地当前分支最后一次 commmit id
* mergedMaster：最后一次 commit id 是否已经合入 master

```shell
$ dev git
```


#### reset 命令：回滚变更

支持回滚本地所有的变更，包括本地已经 commit 但是还没有 push 的变更

```shell
$ dev reset
```

#### mergeto 命令：将当前分支合并到目标分支

包含如下功能：
+ 检查未提交的更改：在执行合并操作之前，会检查是否有未提交的更改，并提示用户提交或暂存这些更改。
+ 执行合并操作：将当前分支合并到目标分支，并处理任何合并冲突。

```shell
$ dev mergeto <target-branch>
```

#### lock 命令：锁定/解锁代码提交

用于防止错误提交代码到远程仓库。当执行 `dev lock` 后，会给当前仓库 `origin`（远程）的 url 前面加上 `locked:` 前缀（如果已经有该前缀则不重复添加），此时无法使用 `dev ps` 或 `dev push` 命令提交代码，直到使用 `dev lock --unlock` 解锁（移除 `locked:` 前缀）。

包含如下功能：
+ 锁定提交：执行 `dev lock` 后，给远程仓库 url 加上 `locked:` 前缀，阻止 `dev ps` 和 `dev push` 命令的执行，避免错误提交代码。
+ 解锁提交：执行 `dev lock --unlock` 后，移除远程仓库 url 的 `locked:` 前缀，恢复正常的代码提交功能。

```shell
# 锁定，阻止代码提交
$ dev lock

# 解锁，允许代码提交
$ dev lock --unlock
```

#### pl/pull 命令：拉取远程代码

执行 `git pull origin <当前分支>`。如果当前仓库处于锁定状态（远程 url 带有 `locked:` 前缀），会在 pull 之前自动临时恢复远程 url，pull 完成后再重新加上 `locked:` 前缀，锁定状态不受影响。

```shell
$ dev pull
# 或
$ dev pl
```

### init 命令：初始化项目

通过 `dev init` 命令，可以快速初始化项目。当你在命令行中执行 `dev init` 时，系统会提示你输入项目目录名称。如果你输入 './'，则项目会在当前目录下初始化。这使得在已有目录中快速开始一个新项目变得非常方便。

```shell
$ dev init
```

目前提供如下项目脚手架模板


|名称|语言|环境| 描述 |
|---|---|---|---|
|ts-node| Typescript | Node.js | 纯 NPM 包 |
|ts-bin| Typescript | Node.js | 命令行工具 |
|ts-web| Typescript | Browser | 浏览器工具包 |
|ts-react| Typescript | Browser | 浏览器 React 组件 |


### static 命令：在某个目录启动本地开发 server
```shell
$ dev static
$ dev static --port=12777
$ dev static --dir=./src
$ dev static --ssl
$ dev static --ssl --ssl-cert=path/to/cert.pem --ssl-key=path/to/key.pem
```
* 默认端口：12777，可以通过 `--port` 参数指定
* 默认目录：当前执行目录，可以通过 `--dir` 参数指定
* 此服务默认携带 CORS 跨域支持
* 支持 `--ssl` 参数来启用 HTTPS，提供默认的 `127.0.0.1` 证书，也可以使用 `--ssl-cert` 和 `--ssl-key` 参数来指定 SSL 证书和密钥文件的路径


### proxy 命令：代理请求
```shell
# 将 12778 端口的 https 请求代理到 12777 端口的 http server
$ dev proxy --port=12778 --target=12777 --ssl

# 将 12778 端口的 http 请求代理到 https://www.baidu.com
$ dev proxy --port=12778 --target=https://www.baidu.com

```


### where 命令：查找本地的全局命令位置
```shell
$ dev where npm

# 会有如下输出
npm -> /usr/local/bin/npm [bin]
npm -> /usr/local/lib/node_modules/npm/bin/npm-cli.js [link]
```

查找对应的命令的可执行文件(bin)所在位置。
如果对应的可执行文件是个软连，还会继续寻找原始的路径位置，进行输出。



### find 命令：在当前目录下搜索内容和文件名

根据关键词，递归搜索当前目录下所有文件中匹配的内容，同时也会搜索文件名中包含该关键词的文件。

```shell
# 搜索内容和文件名中包含 "xxx" 的结果
$ dev find "xxx"

# 别名
$ dev f "xxx"

# 限制每类结果的数量（达到后即停止搜索）
$ dev find "xxx" --limit=20

# 同时搜索被忽略的目录/文件（node_modules 和以 . 开头的目录/文件）
$ dev find "xxx" --all

# 指定文件进行搜索 
$ dev find "xxx" -f="**/*.ts"
```

包含如下功能：
+ 内容搜索：展示匹配到的文件名、行号以及对应内容（包含匹配关键词前后的字符作为上下文）。
+ 文件名搜索：展示文件名中包含关键词的文件。
+ 数量控制：默认最多展示 100 条结果（文件内容最多 50 个、文件名最多 50 个），同时会展示总共匹配到多少个文件内容和文件名。
+ `--limit` 参数：覆盖默认的展示数量；当文件内容和文件名都达到该数量后，会停止继续搜索。
+ `--all` 参数：默认会过滤 `node_modules` 目录以及以 `.` 开头的目录和文件，使用 `--all` 可以搜索这些被忽略的内容。
+ 自动跳过二进制文件，避免输出乱码。

### cmd/run 命令：列出并运行项目内可执行的命令

执行后会自动分析当前项目，列出所有可执行的命令，并通过可搜索的列表选择后直接运行（在当前终端中交互式运行，支持本地服务、构建等长任务）。

```shell
$ dev cmd
# 或
$ dev run
```

命令列表来源于：
+ `package.json` 中的 `scripts`（生成 `npm run <name>`）
+ `Cargo.toml` 中的 `name`（生成 `cargo build --release -p <name>`）
+ Xcode 工程（`*.xcodeproj/project.pbxproj`，生成 `xcodebuild` 命令）
+ `README.md`（包含大写版本）中的 ` ```bash ` / ` ```sh ` / ` ```shell ` 代码块，代码块上方的 `#` 注释会作为命令名称

### 其他更多命令
```shell
$ dev -h
```
---
© MIT LICENSE 
