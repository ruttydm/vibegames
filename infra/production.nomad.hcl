variable "image" {
  type = string
  validation {
    condition     = var.image != "" && regex_replace(var.image, "^.+@sha256:[a-f0-9]{64}$", "") == ""
    error_message = "Deploy an immutable OCI image digest."
  }
}

# VibeGames (games.gingermedia.biz) on the Ashburn host. The shared ingress and apps-router
# send the hostname to this service. The only secret is the password of the database with the star
# ratings. Without it, or without the database, the site runs and no stars show.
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

    # Prompt Wars writes its wars to alloc/data, because a war can last longer than a release. Nomad hands that
    # folder to the next allocation. It may be empty: then the game starts without old wars.
    ephemeral_disk {
      size    = 300
      sticky  = true
      migrate = true
    }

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

      # nomadVar alone would wait for the variable and keep the site down; with the check it starts without.
      # A changed password is used from the next release on: a restart would end every game.
      template {
        destination = "secrets/app.env"
        data        = <<-EOT
          {{ if nomadVarExists "nomad/jobs/vibegames-production" }}{{ with nomadVar "nomad/jobs/vibegames-production" }}
          DATABASE_URL={{ printf "postgres://vibegames:%s@127.0.0.1:5432/vibegames" (.DB_PASSWORD | urlquery | replaceAll "+" "%20") | toJSON }}
          {{ end }}{{ end }}
        EOT
        env         = true
        change_mode = "noop"
      }

      resources {
        cpu        = 200
        memory     = 256
        memory_max = 512
      }

      logs {
        max_files     = 3
        max_file_size = 10
      }
    }
  }
}
