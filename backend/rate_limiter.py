import time
from collections import defaultdict
from threading import Lock
from fastapi import HTTPException, status


class SlidingWindowRateLimiter:
    """
    Lightweight, thread-safe in-memory sliding window rate limiter.
    Restricts requests per identifier (e.g. user_id or IP) over a rolling time window.
    Zero external dependencies.
    """

    def __init__(self, max_requests: int = 20, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.records = defaultdict(list)
        self.lock = Lock()

    def check_rate_limit(self, identifier: str) -> None:
        """
        Verify request count for identifier.
        Raises HTTP 429 Too Many Requests if limit is exceeded.
        """
        now = time.time()
        with self.lock:
            cutoff = now - self.window_seconds
            # Evict timestamps outside the rolling window
            valid_timestamps = [t for t in self.records[identifier] if t > cutoff]
            self.records[identifier] = valid_timestamps

            if len(valid_timestamps) >= self.max_requests:
                oldest_timestamp = valid_timestamps[0]
                retry_after = max(1, int(self.window_seconds - (now - oldest_timestamp)) + 1)
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=(
                        f"Rate limit exceeded: maximum {self.max_requests} legal questions "
                        f"per {self.window_seconds} seconds allowed. Please try again in {retry_after}s."
                    ),
                    headers={"Retry-After": str(retry_after)}
                )

            self.records[identifier].append(now)

    def reset(self, identifier: str = None) -> None:
        """Reset records for testing purposes."""
        with self.lock:
            if identifier:
                self.records.pop(identifier, None)
            else:
                self.records.clear()


# Default singleton limiter: 20 requests per minute per user
general_qa_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60)
