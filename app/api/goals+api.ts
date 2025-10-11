import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { title, notes, dueDate, priority } = await req.json();

    // Return the goal data that should be added to the client-side store
    const goal = {
      id: crypto.randomUUID?.() ?? String(Date.now()),
      title,
      notes,
      dueDate,
      priority,
      createdAt: new Date().toISOString()
    };

    return NextResponse.json({
      status: 'ok',
      goal,
      message: `Goal "${title}" created successfully!`
    });
  } catch (error) {
    console.error('Error creating goal:', error);
    return NextResponse.json(
      { status: 'error', message: 'Failed to create goal' },
      { status: 500 }
    );
  }
}