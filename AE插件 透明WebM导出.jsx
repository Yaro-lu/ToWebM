#target aftereffects
#targetengine "transparentWebMExporter"

/*
 * Transparent WebM Exporter for After Effects
 * Minimal ScriptUI panel: current comp -> AE lossless alpha AVI -> VP9 alpha WebM.
 * FFmpeg is discovered from the current AE folder, this script's folder, or PATH.
 * FFmpeg is NOT bundled with this script.
 */

(function transparentWebMExporter(thisObj) {
    var SCRIPT_NAME = "透明 WebM 导出";
    var SETTINGS_SECTION = "TransparentWebMExporter";
    var SETTINGS_FFMPEG = "ffmpegPath";
    var SETTINGS_FOLDER = "lastOutputFolder";
    var SUCCESS_MARKER = "__AE_TRANSPARENT_WEBM_OK__";
    var FFMPEG_DOWNLOAD_URL = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";

    function trimText(value) {
        return String(value || "").replace(/^\s+|\s+$/g, "");
    }

    function lower(value) {
        return String(value || "").toLowerCase();
    }

    function containsAny(value, words) {
        var text = lower(value);
        var i;
        for (i = 0; i < words.length; i += 1) {
            if (text.indexOf(lower(words[i])) >= 0) {
                return true;
            }
        }
        return false;
    }

    function safeFileStem(value) {
        var stem = trimText(value).replace(/[\\\/:*?"<>|]/g, "_");
        stem = stem.replace(/[\. ]+$/g, "");
        if (!stem) {
            stem = "composition";
        }
        return stem;
    }

    function quoteArg(value) {
        return "\"" + String(value).replace(/"/g, "\"\"") + "\"";
    }

    function assertSafeCommandPath(pathValue) {
        var pathText = String(pathValue || "");
        if (/[\r\n\u0000]/.test(pathText)) {
            throw new Error("路径包含不支持的控制字符：\n" + pathText);
        }
    }

    function compactLog(value) {
        var text = trimText(String(value || ""));
        if (text.length > 1600) {
            text = "…\n" + text.substring(text.length - 1600);
        }
        return text;
    }

    function runChecked(executable, args) {
        var marker = SUCCESS_MARKER + "_" + String((new Date()).getTime()) + "_" + String(Math.floor(Math.random() * 100000000));
        var command = quoteArg(executable);
        var wrapped;
        var output;
        var normalizedOutput;
        var i;

        for (i = 0; i < args.length; i += 1) {
            command += " " + quoteArg(args[i]);
        }
        wrapped = "cmd.exe /d /q /s /c \"" + command + " 2>&1 && echo " + marker + "\"";
        output = system.callSystem(wrapped);
        normalizedOutput = String(output || "").replace(/\u0000/g, "");
        return {
            ok: normalizedOutput.indexOf(marker) >= 0,
            output: normalizedOutput
        };
    }

    function savedSetting(key) {
        try {
            if (app.settings.haveSetting(SETTINGS_SECTION, key)) {
                return app.settings.getSetting(SETTINGS_SECTION, key);
            }
        } catch (ignore) {
        }
        return "";
    }

    function saveSetting(key, value) {
        try {
            app.settings.saveSetting(SETTINGS_SECTION, key, String(value));
        } catch (ignore) {
        }
    }

    function addCandidate(candidates, pathValue) {
        var pathText = trimText(pathValue);
        var i;
        if (!pathText) {
            return;
        }
        for (i = 0; i < candidates.length; i += 1) {
            if (lower(candidates[i]) === lower(pathText)) {
                return;
            }
        }
        candidates.push(pathText);
    }

    function inspectFFmpegCapabilities(pathValue) {
        var file = new File(pathValue);
        var report = {ok: false, missing: [], detail: ""};
        if (!file.exists) {
            report.missing.push("ffmpeg.exe 文件不存在");
            return report;
        }
        try {
            assertSafeCommandPath(file.fsName);
        } catch (capabilityError) {
            report.missing.push("检测异常：" + capabilityError.toString());
        }
        report.ok = report.missing.length === 0;
        return report;
    }

    function ffmpegSupportsVp9(pathValue) {
        return inspectFFmpegCapabilities(pathValue).ok;
    }

    function candidatesFromPath() {
        var candidates = [];
        var result;
        var lines;
        var i;
        try {
            result = system.callSystem("where.exe ffmpeg");
            lines = String(result || "").split(/\r?\n/);
            for (i = 0; i < lines.length; i += 1) {
                addCandidate(candidates, lines[i]);
            }
        } catch (ignore) {
        }
        return candidates;
    }

    function openWebUrl(url) {
        try {
            system.callSystem("cmd.exe /d /q /c start \"\" " + quoteArg(url));
        } catch (openError) {
            alert("无法自动打开浏览器，请复制下面的链接手动下载：\n\n" + url, SCRIPT_NAME);
        }
    }

    function chooseOrDownloadFFmpeg() {
        var dialog = new Window("dialog", "未找到 FFmpeg");
        var message;
        var urlField;
        var hint;
        var buttons;
        var chooseButton;
        var downloadButton;
        var cancelButton;
        var selectedFile = null;

        dialog.orientation = "column";
        dialog.alignChildren = ["fill", "top"];
        dialog.spacing = 10;
        dialog.margins = 16;

        message = dialog.add(
            "statictext",
            undefined,
            "没有自动找到可用的 ffmpeg.exe。你可以选择电脑里已有的文件，或者下载 Windows Essentials ZIP。下载并解压后，请选择 bin\\ffmpeg.exe。",
            {multiline: true}
        );
        message.preferredSize = [440, 54];

        urlField = dialog.add("edittext", undefined, FFMPEG_DOWNLOAD_URL, {readonly: true});
        urlField.preferredSize.width = 440;
        hint = dialog.add("statictext", undefined, "下载源：FFmpeg 官网列出的 gyan.dev Windows 构建");

        buttons = dialog.add("group");
        buttons.orientation = "row";
        buttons.alignment = ["right", "center"];
        chooseButton = buttons.add("button", undefined, "选择 ffmpeg.exe");
        downloadButton = buttons.add("button", undefined, "下载 FFmpeg ZIP");
        cancelButton = buttons.add("button", undefined, "取消", {name: "cancel"});

        chooseButton.onClick = function () {
            var chosen = File.openDialog("选择 ffmpeg.exe", "ffmpeg.exe:ffmpeg.exe");
            if (chosen) {
                selectedFile = chosen;
                dialog.close(1);
            }
        };

        downloadButton.onClick = function () {
            openWebUrl(FFMPEG_DOWNLOAD_URL);
            hint.text = "下载已交给浏览器；解压后点击“选择 ffmpeg.exe”。";
            dialog.layout.layout(true);
        };

        cancelButton.onClick = function () {
            dialog.close(0);
        };

        dialog.center();
        dialog.show();
        return selectedFile;
    }

    function findFFmpeg() {
        var candidates = [];
        var pathCandidates;
        var chosen;
        var capabilityReport;
        var i;

        addCandidate(candidates, savedSetting(SETTINGS_FFMPEG));
        addCandidate(candidates, Folder.startup.fsName + "\\ffmpeg.exe");
        try {
            addCandidate(candidates, new File($.fileName).parent.fsName + "\\ffmpeg.exe");
        } catch (ignoreScriptPath) {
        }

        pathCandidates = candidatesFromPath();
        for (i = 0; i < pathCandidates.length; i += 1) {
            addCandidate(candidates, pathCandidates[i]);
        }

        for (i = 0; i < candidates.length; i += 1) {
            if (ffmpegSupportsVp9(candidates[i])) {
                saveSetting(SETTINGS_FFMPEG, new File(candidates[i]).fsName);
                return new File(candidates[i]).fsName;
            }
        }

        chosen = chooseOrDownloadFFmpeg();
        if (!chosen) {
            throw new Error("未选择 FFmpeg，导出已取消。\n\n本面板不会打包 FFmpeg。");
        }
        capabilityReport = inspectFFmpegCapabilities(chosen.fsName);
        if (!capabilityReport.ok) {
            throw new Error(
                "所选 FFmpeg 文件不可用：\n\n" + chosen.fsName +
                "\n\n缺少或检测失败：\n- " + capabilityReport.missing.join("\n- ") +
                (capabilityReport.detail ? "\n\nFFmpeg 返回：\n" + capabilityReport.detail : "")
            );
        }
        saveSetting(SETTINGS_FFMPEG, chosen.fsName);
        return chosen.fsName;
    }

    function templateScore(name) {
        var text = lower(name);
        var score = 0;
        var hasAlpha = containsAny(text, ["alpha", "透明", "阿尔法", "アルファ", "알파"]);
        var hasLossless = containsAny(text, ["lossless", "无损", "無損失", "ロスレス", "무손실"]);
        var alphaOnly = containsAny(text, ["alpha only", "仅 alpha", "仅限 alpha", "只含 alpha", "アルファのみ", "알파만"]);

        if (!hasAlpha || !hasLossless || alphaOnly) {
            return -1;
        }
        score += 100;
        if (hasLossless) {
            score += 80;
        }
        if (text === "lossless with alpha") {
            score += 100;
        }
        return score;
    }

    function findAlphaTemplate(outputModule) {
        var templates = outputModule.templates;
        var bestName = "";
        var bestScore = -1;
        var score;
        var i;

        for (i = 0; i < templates.length; i += 1) {
            score = templateScore(templates[i]);
            if (score > bestScore) {
                bestScore = score;
                bestName = templates[i];
            }
        }

        if (!bestName) {
            throw new Error(
                "AE 中没有找到 RGB + Alpha 的无损输出模块模板。\n\n" +
                "请先在渲染队列中把输出模块设为 RGB + Alpha、Straight (Unmatted)，" +
                "并保存为名称含 Alpha 的模板。"
            );
        }
        return bestName;
    }

    function makeTemporaryAvi(comp) {
        var stamp = String((new Date()).getTime()) + "_" + String(Math.floor(Math.random() * 100000));
        var stem = safeFileStem(comp.name).substring(0, 48);
        return new File(Folder.temp.fsName + "\\AEWebM_" + stem + "_" + stamp + ".avi");
    }

    function renderIntermediate(comp, tempFile, setStatus) {
        var queue = app.project.renderQueue;
        var disabledItems = [];
        var queueItem = null;
        var outputModule = null;
        var templateName = "";
        var actualOutput = null;
        var item;
        var i;

        if (queue.rendering) {
            throw new Error("AE 渲染队列正在渲染，请等待当前渲染结束后再试。");
        }

        try {
            for (i = 1; i <= queue.numItems; i += 1) {
                item = queue.item(i);
                try {
                    if (item.render) {
                        item.render = false;
                        disabledItems.push(i);
                    }
                } catch (ignoreDisable) {
                }
            }

            queueItem = queue.items.add(comp);
            outputModule = queueItem.outputModule(1);
            templateName = findAlphaTemplate(outputModule);
            outputModule.applyTemplate(templateName);
            outputModule.file = tempFile;
            queueItem.render = true;

            setStatus("AE 正在渲染透明中间文件…");
            queue.render();

            if (queueItem.status !== RQItemStatus.DONE) {
                throw new Error("AE 未完成中间文件渲染，状态代码：" + queueItem.status);
            }

            actualOutput = new File(outputModule.file.fsName);
            if (!actualOutput.exists || actualOutput.length <= 0) {
                throw new Error("AE 报告渲染完成，但没有生成有效的中间文件。");
            }
            return {
                file: actualOutput,
                templateName: templateName
            };
        } finally {
            if (queueItem) {
                try {
                    queueItem.remove();
                } catch (ignoreRemove) {
                }
            }
            for (i = 0; i < disabledItems.length; i += 1) {
                try {
                    queue.item(disabledItems[i]).render = true;
                } catch (ignoreRestore) {
                }
            }
        }
    }

    function buildEncodeArguments(inputFile, stagedFile, crf, keepAlpha) {
        var pixelFormat = keepAlpha ? "yuva420p" : "yuv420p";
        var filter = "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=" + pixelFormat +
            ",setparams=range=limited:colorspace=bt709:color_primaries=bt709:color_trc=bt709";
        var args = [
            "-y", "-hide_banner", "-loglevel", "error", "-nostdin",
            "-i", inputFile.fsName,
            "-map", "0:v:0", "-map", "0:a:0?",
            "-vf", filter,
            "-c:v", "libvpx-vp9", "-pix_fmt", pixelFormat,
            "-b:v", "0", "-crf", crf,
            "-deadline", "good", "-cpu-used", "2", "-row-mt", "1"
        ];
        if (keepAlpha) {
            args.push("-auto-alt-ref", "0", "-metadata:s:v:0", "alpha_mode=1");
        }
        args.push(
            "-color_range", "tv", "-colorspace", "bt709",
            "-color_primaries", "bt709", "-color_trc", "bt709",
            "-c:a", "libopus", "-b:a", "128k",
            "-f", "webm", stagedFile.fsName
        );
        return args;
    }

    function buildValidationArguments(stagedFile, keepAlpha) {
        var args = ["-hide_banner", "-loglevel", "error", "-nostdin"];
        if (keepAlpha) {
            args.push("-c:v", "libvpx-vp9");
        }
        args.push("-i", stagedFile.fsName, "-map", "0:v:0", "-an");
        if (keepAlpha) {
            args.push("-vf", "alphaextract");
        }
        args.push("-f", "null", "NUL");
        return args;
    }

    function buildSourceAlphaValidationArguments(inputFile) {
        return [
            "-hide_banner", "-loglevel", "error", "-nostdin",
            "-i", inputFile.fsName,
            "-map", "0:v:0", "-frames:v", "1", "-an",
            "-vf", "alphaextract",
            "-f", "null", "NUL"
        ];
    }

    function publishStagedFile(stagedFile, outputFile) {
        var destinationPath = outputFile.fsName;
        var destinationName = outputFile.name;
        var destinationFolder = outputFile.parent;
        var existingFile = new File(destinationPath);
        var backupFile = new File(
            destinationFolder.fsName + "\\" + destinationName + ".aewebm.backup." + String((new Date()).getTime())
        );
        var published = false;
        var copied = false;
        var restored;
        var warnings = [];

        if (existingFile.exists && !existingFile.rename(backupFile.name)) {
            throw new Error("无法备份并覆盖目标文件，它可能正在被其他程序占用：\n" + destinationPath);
        }

        try {
            if (stagedFile.rename(destinationName)) {
                published = true;
            } else {
                copied = stagedFile.copy(destinationPath);
                published = copied && (new File(destinationPath)).exists && (new File(destinationPath)).length > 0;
                if (published) {
                    if (!stagedFile.remove()) {
                        warnings.push("暂存 WebM 未能删除：\n" + stagedFile.fsName);
                    }
                }
            }

            if (!published || !(new File(destinationPath)).exists || (new File(destinationPath)).length <= 0) {
                throw new Error("WebM 已生成，但无法移动到目标位置：\n" + destinationPath);
            }

            if (backupFile.exists) {
                if (!backupFile.remove()) {
                    warnings.push("旧文件备份未能删除：\n" + backupFile.fsName);
                }
            }
        } catch (publishError) {
            existingFile = new File(destinationPath);
            if (existingFile.exists) {
                existingFile.remove();
            }
            if (backupFile.exists) {
                restored = backupFile.rename(destinationName);
                if (!restored) {
                    throw new Error(
                        publishError.toString() +
                        "\n\n旧文件未能自动恢复，备份保留在：\n" + backupFile.fsName
                    );
                }
            }
            throw publishError;
        }
        return warnings;
    }

    function encodeAndValidate(ffmpegPath, inputFile, outputFile, crf, keepAlpha, setStatus) {
        var stagedFile = new File(outputFile.fsName + ".aewebm.part");
        var sourceAlphaResult;
        var encodeResult;
        var validationResult;
        var cleanupNote = "";

        assertSafeCommandPath(ffmpegPath);
        assertSafeCommandPath(inputFile.fsName);
        assertSafeCommandPath(outputFile.fsName);
        assertSafeCommandPath(stagedFile.fsName);

        if (stagedFile.exists) {
            if (!stagedFile.remove()) {
                throw new Error("无法删除上次遗留的暂存文件：\n" + stagedFile.fsName);
            }
        }

        if (keepAlpha) {
            setStatus("正在确认 AE 中间文件的 Alpha 通道…");
            sourceAlphaResult = runChecked(ffmpegPath, buildSourceAlphaValidationArguments(inputFile));
            if (!sourceAlphaResult.ok) {
                throw new Error(
                    "AE 中间文件没有可读取的 Alpha 通道。\n\n" +
                    "请确认输出模块为 RGB + Alpha、Straight (Unmatted)。\n\n" +
                    compactLog(sourceAlphaResult.output)
                );
            }
        }

        setStatus("FFmpeg 正在编码 VP9 WebM…");
        encodeResult = runChecked(ffmpegPath, buildEncodeArguments(inputFile, stagedFile, crf, keepAlpha));
        if (!encodeResult.ok || !stagedFile.exists || stagedFile.length <= 0) {
            if (stagedFile.exists) {
                if (!stagedFile.remove()) {
                    cleanupNote = "\n\n暂存文件未能删除：\n" + stagedFile.fsName;
                }
            }
            throw new Error("FFmpeg 编码失败。\n\n" + compactLog(encodeResult.output) + cleanupNote);
        }

        setStatus(keepAlpha ? "正在验证透明通道…" : "正在验证 WebM…");
        validationResult = runChecked(ffmpegPath, buildValidationArguments(stagedFile, keepAlpha));
        if (!validationResult.ok) {
            if (!stagedFile.remove()) {
                cleanupNote = "\n\n暂存文件未能删除：\n" + stagedFile.fsName;
            }
            throw new Error(
                (keepAlpha ? "WebM 已编码，但透明通道验证失败。" : "WebM 完整性验证失败。") +
                "\n\n" + compactLog(validationResult.output) + cleanupNote
            );
        }

        return publishStagedFile(stagedFile, outputFile);
    }

    function ensureWebmExtension(file) {
        if (!/\.webm$/i.test(file.name)) {
            return new File(file.fsName + ".webm");
        }
        return file;
    }

    function activeComp() {
        if (!app.project || !(app.project.activeItem instanceof CompItem)) {
            return null;
        }
        return app.project.activeItem;
    }

    function defaultOutputFile(comp) {
        var folderPath = savedSetting(SETTINGS_FOLDER);
        var folder = folderPath ? new Folder(folderPath) : Folder.desktop;
        if (!folder.exists) {
            folder = Folder.desktop;
        }
        return new File(folder.fsName + "\\" + safeFileStem(comp ? comp.name : "composition") + ".webm");
    }

    function openContainingFolder(file) {
        try {
            system.callSystem("explorer.exe /select," + quoteArg(file.fsName));
        } catch (ignore) {
            try {
                file.parent.execute();
            } catch (ignoreAgain) {
            }
        }
    }

    function buildUI(owner) {
        var panel = (owner instanceof Panel) ? owner : new Window("palette", SCRIPT_NAME, undefined, {resizeable: true});
        var outputPanel;
        var outputRow;
        var outputField;
        var browseButton;
        var qualityPanel;
        var qualityHigh;
        var qualityRecommended;
        var qualitySmall;
        var optionRow;
        var alphaCheckbox;
        var openFolderCheckbox;
        var exportButton;
        var statusText;
        var outputWasChosen = false;
        var exporting = false;

        panel.orientation = "column";
        panel.alignChildren = ["fill", "top"];
        panel.spacing = 10;
        panel.margins = 14;

        panel.add("statictext", undefined, "当前合成 → 透明 VP9 WebM");

        outputPanel = panel.add("panel", undefined, "输出");
        outputPanel.orientation = "column";
        outputPanel.alignChildren = ["fill", "center"];
        outputPanel.margins = 10;

        outputRow = outputPanel.add("group");
        outputRow.orientation = "row";
        outputRow.alignChildren = ["fill", "center"];
        outputField = outputRow.add("edittext", undefined, "", {readonly: true});
        outputField.preferredSize.width = 275;
        browseButton = outputRow.add("button", undefined, "选择…");

        qualityPanel = panel.add("panel", undefined, "质量 / 文件大小");
        qualityPanel.orientation = "column";
        qualityPanel.alignChildren = ["left", "center"];
        qualityPanel.margins = 10;
        qualityHigh = qualityPanel.add("radiobutton", undefined, "高清（CRF 20）");
        qualityRecommended = qualityPanel.add("radiobutton", undefined, "推荐（CRF 28）");
        qualitySmall = qualityPanel.add("radiobutton", undefined, "小体积（CRF 34）");
        qualityRecommended.value = true;

        optionRow = panel.add("group");
        optionRow.orientation = "column";
        optionRow.alignChildren = ["left", "center"];
        alphaCheckbox = optionRow.add("checkbox", undefined, "保留透明通道");
        openFolderCheckbox = optionRow.add("checkbox", undefined, "导出后打开文件夹");
        alphaCheckbox.value = true;
        openFolderCheckbox.value = true;

        exportButton = panel.add("button", undefined, "一键导出 WebM");
        exportButton.preferredSize.height = 34;
        statusText = panel.add("statictext", undefined, "就绪");

        function updateDefaultOutput() {
            var comp;
            if (outputWasChosen || exporting) {
                return;
            }
            comp = activeComp();
            outputField.text = defaultOutputFile(comp).fsName;
        }

        function setStatus(text) {
            statusText.text = text;
            try {
                panel.update();
            } catch (ignore) {
            }
        }

        browseButton.onClick = function () {
            var comp = activeComp();
            var seed = outputField.text ? new File(outputField.text) : defaultOutputFile(comp);
            var chosen = seed.saveDlg("保存透明 WebM", "WebM 文件:*.webm");
            if (chosen) {
                chosen = ensureWebmExtension(chosen);
                outputField.text = chosen.fsName;
                outputWasChosen = true;
                saveSetting(SETTINGS_FOLDER, chosen.parent.fsName);
            }
        };

        exportButton.onClick = function () {
            var comp = activeComp();
            var outputFile;
            var ffmpegPath;
            var tempFile = null;
            var rendered;
            var cleanupWarnings;
            var crf = qualityHigh.value ? "20" : (qualitySmall.value ? "34" : "28");

            if (!comp) {
                alert("请先在项目或时间线中选中一个合成。", SCRIPT_NAME);
                return;
            }

            if (!outputWasChosen) {
                outputField.text = defaultOutputFile(comp).fsName;
            } else if (!outputField.text) {
                outputField.text = defaultOutputFile(comp).fsName;
            }
            outputFile = ensureWebmExtension(new File(outputField.text));
            outputField.text = outputFile.fsName;

            if (!outputFile.parent.exists) {
                alert("输出文件夹不存在：\n" + outputFile.parent.fsName, SCRIPT_NAME);
                return;
            }
            if (outputFile.exists && !confirm("文件已存在，是否覆盖？\n\n" + outputFile.fsName)) {
                setStatus("已取消");
                return;
            }

            exporting = true;
            exportButton.enabled = false;
            browseButton.enabled = false;
            setStatus("正在检查 FFmpeg…");

            try {
                ffmpegPath = findFFmpeg();
                tempFile = makeTemporaryAvi(comp);
                rendered = renderIntermediate(comp, tempFile, setStatus);
                tempFile = rendered.file;
                cleanupWarnings = encodeAndValidate(
                    ffmpegPath,
                    tempFile,
                    outputFile,
                    crf,
                    alphaCheckbox.value,
                    setStatus
                );

                if (tempFile.exists && !tempFile.remove()) {
                    cleanupWarnings.push("透明中间 AVI 未能删除：\n" + tempFile.fsName);
                }
                setStatus((cleanupWarnings.length ? "完成（有清理提示）：" : "完成：") + outputFile.name);
                if (openFolderCheckbox.value) {
                    openContainingFolder(outputFile);
                }
                if (cleanupWarnings.length) {
                    alert("WebM 已成功导出，但有文件未能自动清理：\n\n" + cleanupWarnings.join("\n\n"), SCRIPT_NAME);
                }
            } catch (error) {
                setStatus("导出失败");
                alert(
                    "导出失败：\n\n" + error.toString() +
                    (tempFile && tempFile.exists ? "\n\n中间文件已保留：\n" + tempFile.fsName : ""),
                    SCRIPT_NAME
                );
            } finally {
                exporting = false;
                exportButton.enabled = true;
                browseButton.enabled = true;
            }
        };

        panel.onActivate = updateDefaultOutput;
        panel.onResizing = panel.onResize = function () {
            this.layout.resize();
        };

        updateDefaultOutput();
        panel.layout.layout(true);
        panel.layout.resize();

        if (panel instanceof Window) {
            panel.center();
            panel.show();
        }
        return panel;
    }

    buildUI(thisObj);
}(this));
