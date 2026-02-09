
/**
 * 本地视觉感知引擎服务 (TensorFlow.js + COCO-SSD)
 * 增加了进度追踪功能
 */

export interface LocalDetection {
    class: string;
    bbox: [number, number, number, number];
    score: number;
}

let model: any = null;
let loadingPromise: Promise<any> | null = null;
let loadStatus: 'IDLE' | 'LOADING' | 'WARMING' | 'READY' | 'ERROR' = 'IDLE';
let loadProgress: number = 0;
let progressInterval: any = null;

export const getModelStatus = () => loadStatus;
export const getLoadingProgress = () => loadProgress;

/**
 * 模拟平滑进度增长
 */
const startProgressSimulation = (start: number, end: number, duration: number) => {
    if (progressInterval) clearInterval(progressInterval);
    const startTime = Date.now();
    progressInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const ratio = Math.min(elapsed / duration, 1);
        loadProgress = Math.floor(start + (end - start) * ratio);
        if (ratio >= 1) clearInterval(progressInterval);
    }, 50);
};

/**
 * 引擎预热
 */
const warmUp = async (modelInstance: any) => {
    loadStatus = 'WARMING';
    startProgressSimulation(85, 99, 1500);
    try {
        const dummy = document.createElement('canvas');
        dummy.width = 100;
        dummy.height = 100;
        await modelInstance.detect(dummy);
        console.log("[VisionService] AI 引擎预热成功");
    } catch (e) {
        console.warn("[VisionService] 预热过程异常:", e);
    }
};

const waitForGlobals = async (timeout = 10000): Promise<boolean> => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        // @ts-ignore
        if (window.tf && window.cocoSsd) return true;
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    return false;
};

const loadWithRetry = async (retries = 3, delay = 2000): Promise<any> => {
    let lastError: any = null;
    for (let i = 0; i < retries; i++) {
        try {
            startProgressSimulation(20, 85, 4000); // 模拟权重下载进度
            // @ts-ignore
            return await window.cocoSsd.load({
                base: 'lite_mobilenet_v2' 
            });
        } catch (err: any) {
            lastError = err;
            if (i < retries - 1) {
                await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
            }
        }
    }
    throw lastError;
};

export const initVisionModel = async () => {
    if (model) {
        loadProgress = 100;
        return model;
    }
    if (loadingPromise) return loadingPromise;

    loadStatus = 'LOADING';
    loadProgress = 5;
    
    loadingPromise = (async () => {
        try {
            startProgressSimulation(5, 20, 1000);
            const globalsReady = await waitForGlobals();
            if (!globalsReady) throw new Error("AI 核心依赖库加载超时");

            // @ts-ignore
            await window.tf.ready();
            
            const loadedModel = await loadWithRetry();
            await warmUp(loadedModel);

            model = loadedModel;
            loadStatus = 'READY';
            loadProgress = 100;
            if (progressInterval) clearInterval(progressInterval);
            return model;
        } catch (err: any) {
            console.error("[VisionService] 视觉引擎加载失败:", err);
            loadStatus = 'ERROR';
            loadProgress = 0;
            if (progressInterval) clearInterval(progressInterval);
            loadingPromise = null;
            return null;
        }
    })();

    return loadingPromise;
};

export const detectObjects = async (
    element: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement
): Promise<LocalDetection[]> => {
    if (loadStatus !== 'READY' || !model) return [];
    try {
        const predictions = await model.detect(element, 5, 0.5);
        return predictions.map((p: any) => ({
            class: p.class,
            bbox: p.bbox,
            score: p.score
        }));
    } catch (e) {
        return [];
    }
};
