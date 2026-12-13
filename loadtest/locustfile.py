"""
Load test for the FitCoach API (Stage 4).

Run (the app must be running, e.g. `npm run build && npm start` in web/):
    pip install locust
    locust -f loadtest/locustfile.py --host http://localhost:3000
then open http://localhost:8089, or headless:
    locust -f loadtest/locustfile.py --host http://localhost:3000 \
           --headless -u 50 -r 10 -t 60s --csv loadtest/results/run

Simulated users:
  ClientUser   (weight 8) - logs in as a test client, uses the tracker and the chat
  TrainerUser  (weight 1) - logs in as a trainer and browses client data
  VisitorUser  (weight 2) - not logged in, searches trainers
"""
import random
from datetime import date

from locust import HttpUser, task, between

PASSWORD = "Password123!"
CLIENTS = [f"client{n:02d}@example.com" for n in range(1, 27)]   # client01-26 have a subscription
TRAINERS = [f"trainer{n:02d}@example.com" for n in range(1, 11)]
FOOD_QUERIES = ["chick", "rice", "egg", "oat", "yog", "bread", "salmon", "banana", "pasta", "chees"]


def login(user, email):
    with user.client.post("/api/auth/login", json={"email": email, "password": PASSWORD},
                          name="/api/auth/login", catch_response=True) as r:
        if r.status_code != 200:
            r.failure(f"login failed: {r.status_code}")


class ClientUser(HttpUser):
    weight = 8
    wait_time = between(1, 3)

    def on_start(self):
        login(self, random.choice(CLIENTS))
        self.food_ids = []
        # tools-only clients have no trainer: 403 is the expected answer for them
        with self.client.post("/api/conversations", name="/api/conversations [POST]", catch_response=True) as r:
            self.conversation_id = r.json()["id"] if r.status_code == 200 else None
            if r.status_code == 403:
                r.success()
        self.last_message_id = 0

    @task(4)
    def poll_chat(self):
        # the chat page asks for new messages every 4 seconds
        if not self.conversation_id:
            return
        r = self.client.get(f"/api/conversations/{self.conversation_id}/messages?after={self.last_message_id}",
                            name="/api/conversations/[id]/messages?after")
        if r.ok and r.json()["messages"]:
            self.last_message_id = r.json()["messages"][-1]["id"]

    @task(1)
    def send_message(self):
        if self.conversation_id:
            self.client.post(f"/api/conversations/{self.conversation_id}/messages",
                             json={"body": "Load test message"}, name="/api/conversations/[id]/messages [POST]")

    @task(5)
    def diary_today(self):
        self.client.get(f"/api/food-logs?date={date.today().isoformat()}", name="/api/food-logs?date")

    @task(4)
    def search_food(self):
        r = self.client.get(f"/api/foods?q={random.choice(FOOD_QUERIES)}", name="/api/foods?q")
        if r.ok:
            self.food_ids = [f["id"] for f in r.json()["foods"]] or self.food_ids

    @task(3)
    def log_and_delete_food(self):
        if not self.food_ids:
            return
        r = self.client.post("/api/food-logs", name="/api/food-logs [POST]", json={
            "food_id": random.choice(self.food_ids), "grams": random.randint(50, 300),
            "meal_type": random.choice(["breakfast", "lunch", "dinner", "snack"])})
        if r.status_code == 201:
            self.client.delete(f"/api/food-logs/{r.json()['entry']['id']}", name="/api/food-logs/[id] [DELETE]")

    @task(2)
    def workouts(self):
        r = self.client.get("/api/workouts", name="/api/workouts")
        if r.ok and r.json()["workouts"]:
            w = random.choice(r.json()["workouts"][:10])
            self.client.get(f"/api/workouts/{w['id']}", name="/api/workouts/[id]")

    @task(1)
    def log_weight(self):
        self.client.post("/api/weights", json={"weight_kg": round(random.uniform(55, 95), 1)}, name="/api/weights [POST]")

    @task(1)
    def page_today(self):
        self.client.get("/client", name="/client (page)")


class TrainerUser(HttpUser):
    weight = 1
    wait_time = between(2, 5)

    def on_start(self):
        login(self, random.choice(TRAINERS))

    @task(3)
    def dashboard(self):
        self.client.get("/trainer", name="/trainer (page)")

    @task(1)
    def earnings_report(self):
        self.client.get("/api/reports/trainer-earnings?format=csv", name="/api/reports/trainer-earnings")


class VisitorUser(HttpUser):
    weight = 2
    wait_time = between(1, 4)

    @task
    def search_trainers(self):
        params = random.choice([
            "sort=rating", "city=1&max_km=50&sort=distance", "min_rating=4&max_price=200",
            "mode=online&sort=price_asc", "q=strength",
        ])
        self.client.get(f"/api/trainers?{params}", name="/api/trainers?filters")
