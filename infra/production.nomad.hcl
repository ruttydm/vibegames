variable "image" {
  type = string
  validation {
    condition     = var.image != "" && regex_replace(var.image, "^.+@sha256:[a-f0-9]{64}$", "") == ""
    error_message = "Deploy an immutable OCI image digest."
  }
}

# VibeGames (games.gingermedia.biz) on the Ashburn host. The shared ingress and apps-router
# send the hostname to this service. There is no database and there are no secrets.
job "vibegames-production" {
  namespace   = "apps"
  datacenters = ["ash1"]
  type        = "service"

  group "web" {
    # Rooms and battles live in this one process, so there is never a second copy: with a canary,
    # two friends with the same room code could land on different servers. A release therefore
    # ends the games that are running and takes the site down for a few seconds.
    count          = 1
    shutdown_delay = "2s"

    restart {
      attempts = 3
      interval = "5m"
      delay    = "5s"
      mode     = "delay"
    }

    update {
      max_parallel      = 1
      canary            = 0
      auto_revert       = true
      min_healthy_time  = "10s"
      healthy_deadline  = "3m"
      progress_deadline = "5m"
    }

    network {
      mode = "host"
      port "http" { host_network = "loopback" }
    }

    service {
      name     = "vibegames-production"
      provider = "nomad"
      port     = "http"
      check {
        name     = "Health"
        type     = "http"
        path     = "/up"
        interval = "10s"
        timeout  = "3s"
      }
    }

    task "web" {
      driver       = "docker"
      user         = "1000"
      kill_signal  = "SIGTERM"
      kill_timeout = "10s"

      config {
        image           = var.image
        network_mode    = "host"
        init            = true
        cap_drop        = ["all"]
        security_opt    = ["no-new-privileges"]
        readonly_rootfs = true
      }

      env {
        HOST = "127.0.0.1"
        PORT = "${NOMAD_PORT_http}"
      }

      resources {
        cpu        = 200
        memory     = 160
        memory_max = 512
      }

      logs {
        max_files     = 3
        max_file_size = 10
      }
    }
  }
}
