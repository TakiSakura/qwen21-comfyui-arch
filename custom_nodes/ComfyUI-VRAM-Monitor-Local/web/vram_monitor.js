import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

app.registerExtension({
    name: "local.vram.monitor",
    setup() {
        if (document.getElementById("local-vram-monitor")) return;
        const panel = document.createElement("section");
        panel.id = "local-vram-monitor";
        panel.style.cssText = "position:fixed;left:110px;bottom:60px;width:294px;z-index:1000;background:#202329;color:#f4f4f5;border:1px solid #505560;border-radius:10px;box-shadow:0 4px 20px #0006;font:12px/1.5 system-ui;overflow:hidden";
        panel.innerHTML = `<header style="padding:9px 12px;display:flex;align-items:center;gap:8px;cursor:move;background:#2b3038"><strong style="flex:1">VRAM Monitor</strong><span data-live>Connecting</span><button data-toggle title="Collapse / Expand" style="cursor:pointer">−</button></header><div data-body style="padding:10px 12px"><div data-device style="color:#b8c2cf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div><div style="display:flex;justify-content:space-between;margin-top:7px"><span>Total GPU Usage</span><strong data-used>—</strong></div><div style="position:relative;height:8px;background:#424751;border-radius:4px;margin:6px 0"><div data-bar style="height:100%;width:0;background:#52b788;border-radius:4px"></div><i data-marker style="position:absolute;top:-3px;height:14px;border-left:2px solid #fff;left:50%" title="8 GiB Reference"></i></div><div data-status style="color:#b8c2cf">Waiting for sample</div><div style="display:flex;justify-content:space-between;margin-top:7px"><span>Session Sampled Peak</span><strong data-peak>—</strong></div><div style="display:flex;justify-content:space-between"><span>System RAM</span><span data-ram>—</span></div><div style="display:flex;justify-content:space-between"><span>PyTorch Reserved</span><span data-torch>—</span></div><button data-reset style="margin-top:8px;cursor:pointer">Reset Peak</button><div style="font-size:11px;color:#aeb6c2;margin-top:7px">Sampled every second; includes desktop and other apps.<br>8 GiB is a reference, not a hard limit.</div></div>`;
        document.body.appendChild(panel);
        const find = name => panel.querySelector(`[data-${name}]`);
        const gib = bytes => (bytes / 1024 ** 3).toFixed(2);
        let peak = 0;
        let lastUsed = 0;
        let busy = false;
        let collapsed = false;
        find("toggle").onclick = () => {
            collapsed = !collapsed;
            find("body").hidden = collapsed;
            find("toggle").textContent = collapsed ? "+" : "−";
        };
        find("reset").onclick = () => {
            peak = lastUsed;
            find("peak").textContent = `${gib(peak)} GiB`;
        };
        const header = panel.querySelector("header");
        header.addEventListener("pointerdown", event => {
            if (event.target.closest("button")) return;
            const rect = panel.getBoundingClientRect();
            const dx = event.clientX - rect.left;
            const dy = event.clientY - rect.top;
            header.setPointerCapture(event.pointerId);
            const move = e => {
                panel.style.bottom = "auto";
                panel.style.left = `${Math.max(0, Math.min(innerWidth - panel.offsetWidth, e.clientX - dx))}px`;
                panel.style.top = `${Math.max(0, Math.min(innerHeight - panel.offsetHeight, e.clientY - dy))}px`;
            };
            const end = () => { header.removeEventListener("pointermove", move); };
            header.addEventListener("pointermove", move);
            header.addEventListener("pointerup", end, { once: true });
        });
        async function update() {
            if (busy || document.hidden) return;
            busy = true;
            try {
                const response = await api.fetchApi("/system_stats", { cache: "no-store" });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const stats = await response.json();
                const device = stats.devices.find(d => d.type === "cuda") ?? stats.devices[0];
                if (!device || !device.vram_total) throw new Error("No GPU found");
                const total = device.vram_total;
                lastUsed = Math.max(0, total - device.vram_free);
                peak = Math.max(peak, lastUsed);
                find("device").textContent = device.name;
                find("device").title = device.name;
                find("used").textContent = `${gib(lastUsed)} / ${gib(total)} GiB`;
                find("live").textContent = `${gib(lastUsed)} GiB`;
                find("bar").style.width = `${Math.min(100, lastUsed / total * 100)}%`;
                find("bar").style.background = lastUsed > 8 * 1024 ** 3 ? "#f4a261" : "#52b788";
                find("marker").style.left = `${Math.min(100, 8 * 1024 ** 3 / total * 100)}%`;
                find("status").textContent = lastUsed > 8 * 1024 ** 3 ? "Above 8 GiB Reference" : "At or Below 8 GiB Reference";
                find("status").style.color = lastUsed > 8 * 1024 ** 3 ? "#ffc078" : "#a7d9bd";
                find("peak").textContent = `${gib(peak)} GiB`;
                find("ram").textContent = `${gib(stats.system.ram_total - stats.system.ram_free)} / ${gib(stats.system.ram_total)} GiB`;
                find("torch").textContent = `${gib(device.torch_vram_total)} GiB`;
            } catch (error) {
                find("live").textContent = "Disconnected";
                find("status").textContent = `Waiting for server: ${error.message}`;
            } finally { busy = false; }
        }
        update();
        const timer = setInterval(update, 1000);
        window.addEventListener("pagehide", () => clearInterval(timer), { once: true });
    }
});
