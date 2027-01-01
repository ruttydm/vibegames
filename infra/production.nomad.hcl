# The image of each copy of the site. An empty one is not running yet.
variable "a" {
  type    = string
  default = ""
}
variable "b" {
  type    = string
  default = ""
}
variable "c" {
  type    = string
  default = ""
}
variable "current" {
  type        = string
  description = "The copy for new visitors"
  validation {
    condition     = contains(["a", "b", "c"], var.current)
    error_message = "The current copy is a, b or c."
  }
}

locals {
  images = { for copy, image in { a = var.a, b = var.b, c = var.c } : copy => image if image != "" }
}

# VibeGames (games.gingermedia.biz) on the Ashburn host. Every room lives in the memory of one process, so a
# release doesn't replace that process: it starts a new copy and leaves the others to the people who play
# there (DEPLOYMENT.md). infra/release.ts fills in the variables. The shared apps-router sends each request to
# the copy it belongs to. The only secret is the password of the database with stars and accounts. Without
# it, or without the database, the site runs and everybody is a guest.
job "vibegames-production" {
  namespace   = "apps"
  datacenters = ["ash1"]
  type        = "service"

  dynamic "group" {
    for_each = local.images
    iterator = copy
    labels   = [copy.key]

    content {
      # Never two of the same copy: friends with the same room code could land on different servers.
      count          = 1
      shutdown_delay = "2s"

      # Prompt Wars writes its wars to alloc/data, because a war can last longer than a release. Each copy has its
      # own folder, and Nomad hands it on when that copy gets a new version. It may be empty: then there are no old wars.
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

      # vibegames-a, -b and -c are always there for who plays in that copy. The current one is also
      # vibegames-production, for everybody else. Moving that name restarts nothing.
      dynamic "service" {
        for_each = concat(["vibegames-${copy.key}"], copy.key == var.current ? ["vibegames-production"] : [])
        content {
          name     = service.value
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
      }

      task "web" {
        driver       = "docker"
        user         = "1000"
        kill_signal  = "SIGTERM"
        kill_timeout = "10s"

        config {
          image           = copy.value
          network_mode    = "host"
          init            = true
          cap_drop        = ["all"]
          security_opt    = ["no-new-privileges"]
          readonly_rootfs = true
        }

        env {
          HOST             = "127.0.0.1"
          PORT             = "${NOMAD_PORT_http}"
          NUXT_PUBLIC_COPY = copy.key
          NUXT_APP_CDN_URL = "/_v/${copy.key}"
          ROUTER           = "http://127.0.0.1:18090"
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
}
