FROM node:20-alpine AS build
WORKDIR /app
COPY frontend-landing/package*.json ./frontend-landing/
WORKDIR /app/frontend-landing
RUN npm ci
COPY shared/ /app/shared/
COPY frontend-landing/ ./
ARG VITE_ASHA_URL=http://localhost:5173/login
ARG VITE_DOCTOR_URL=http://localhost:5174/login
ENV VITE_ASHA_URL=${VITE_ASHA_URL}
ENV VITE_DOCTOR_URL=${VITE_DOCTOR_URL}
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/frontend-landing/dist /usr/share/nginx/html
COPY frontend-landing/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
