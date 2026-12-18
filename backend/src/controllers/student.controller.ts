export async function deleteStudent(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        parentId: true,
        parent: {
          select: {
            userId: true,
            user: { select: { role: true } },
          },
        },
      },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      // Cascades to admission, attendance, fees, payments, belt history, tournaments & achievements
      await tx.student.delete({
        where: { id: studentId },
      });

      // If this parent has no other students, clean up their Parent/User account too
      const remainingStudents = await tx.student.count({
        where: { parentId: student.parentId },
      });

      if (remainingStudents === 0 && student.parent.user.role === 'PARENT') {
        await tx.user.delete({
          where: { id: student.parent.userId },
        });
      }
    });

    res.status(200).json({
      success: true,
      message: 'Student deleted successfully.',
    });
  } catch (error) {
    console.error('deleteStudent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete student.',
    });
  }
}