# =========================================================
# ToolBox Studio — landing page thuần HTML/CSS/JS
# Không có bước build: chỉ copy file tĩnh vào nginx.
# =========================================================
FROM nginx:1.27-alpine

LABEL org.opencontainers.image.title="toolbox-landing" \
      org.opencontainers.image.description="Landing page ToolBox Studio (HTML/CSS/JS thuần, kèm mini game rắn săn mồi)" \
      org.opencontainers.image.licenses="UNLICENSED"

# Cấu hình nginx thay cho default.conf của image gốc
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Nội dung trang — chỉ copy đúng những gì cần chạy
COPY index.html   /usr/share/nginx/html/index.html
COPY css/         /usr/share/nginx/html/css/
COPY js/          /usr/share/nginx/html/js/
COPY assets/      /usr/share/nginx/html/assets/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
