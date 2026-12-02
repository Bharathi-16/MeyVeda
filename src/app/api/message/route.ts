import { NextRequest } from "next/server";
import { getMessageController, messageActionController, sendMessageController } from "@/backend/controller/message.controller";

export async function GET(req: NextRequest) {
  return getMessageController(req);
}

export async function POST(req: NextRequest) {
  return sendMessageController(req);
}

export async function PATCH(req: NextRequest) {
  return messageActionController(req);
}
