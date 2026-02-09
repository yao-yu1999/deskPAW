
"""
桌宠核心逻辑库 - v1.3
包含了健康管理、动作检测以及状态机。
"""
from dataclasses import dataclass, field
import time
from typing import Dict, Any, Optional

@dataclass
class PetStats:
    """宠物健康属性。"""
    hunger: float = 80.0
    energy: float = 90.0
    happiness: float = 75.0
    cleanliness: float = 100.0
    level: int = 1

class PetBrain:
    """桌宠的大脑：处理状态衰减和互动逻辑。"""

    def __init__(self, name: str, pet_type: str):
        self.name = name
        self.pet_type = pet_type
        self.stats = PetStats()
        self.is_human_present = False
        self.last_update_time = time.time()
        self.camera_is_ready = False

    def check_camera_health(self) -> Dict[str, Any]:
        """
        检查摄像头服务是否正常。
        返回诊断信息。
        """
        return {
            "service_name": "VisionSystem",
            "status": "READY" if self.camera_is_ready else "IDLE",
            "timestamp": time.time(),
            "message": "摄像头已成功启动" if self.camera_is_ready else "等待摄像头启动"
        }

    def update_tick(self) -> Dict[str, float]:
        """每隔一段时间调用，执行自然衰减。"""
        now = time.time()
        delta = now - self.last_update_time
        self.last_update_time = now

        # 衰减系数
        self.stats.hunger = max(0.0, self.stats.hunger - 0.1 * delta)
        self.stats.energy = max(0.0, self.stats.energy - 0.05 * delta)
        self.stats.happiness = max(0.0, self.stats.happiness - 0.08 * delta)
        self.stats.cleanliness = max(0.0, self.stats.cleanliness - 0.05 * delta)
        
        return self.get_stats_dict()

    def handle_interaction(self, action: str) -> None:
        """处理用户喂食、清洁等互动。"""
        if action == "feed":
            self.stats.hunger = min(100.0, self.stats.hunger + 30.0)
        elif action == "groom":
            self.stats.happiness = min(100.0, self.stats.happiness + 15.0)
        elif action == "clean":
            self.stats.cleanliness = 100.0
        elif action == "play":
            self.stats.happiness = min(100.0, self.stats.happiness + 20.0)

    def on_human_detected(self, detected: bool) -> str:
        """当视觉传感器检测到人类时的逻辑。"""
        self.is_human_present = detected
        if detected:
            self.stats.happiness = min(100.0, self.stats.happiness + 5.0)
            return "人"
        return "无"

    def get_stats_dict(self) -> Dict[str, Any]:
        return {
            "hunger": round(self.stats.hunger, 1),
            "energy": round(self.stats.energy, 1),
            "happiness": round(self.stats.happiness, 1),
            "cleanliness": round(self.stats.cleanliness, 1),
            "is_human_present": self.is_human_present,
            "system_health": "OK"
        }
