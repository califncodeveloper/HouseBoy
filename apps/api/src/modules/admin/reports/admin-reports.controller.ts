import type { Request, Response, NextFunction } from 'express';
import { adminReportsService } from './admin-reports.service.js';
import {
  reportDateRangeQuerySchema,
  workerReportQuerySchema,
  reportExportQuerySchema,
  type ReportExportType,
} from '@house-boy/shared';

/**
 * Controller for Admin Reports & Analytics endpoints.
 */

export async function getReportsOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = reportDateRangeQuerySchema.parse(req.query);
    const data = await adminReportsService.getReportsOverview(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Reports overview retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getBookingReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = reportDateRangeQuerySchema.parse(req.query);
    const data = await adminReportsService.getBookingReports(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Booking reports retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRegistrationReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = reportDateRangeQuerySchema.parse(req.query);
    const data = await adminReportsService.getRegistrationReports(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Registration reports retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getRevenueReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = reportDateRangeQuerySchema.parse(req.query);
    const data = await adminReportsService.getRevenueReports(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Revenue reports retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCategoryReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = reportDateRangeQuerySchema.parse(req.query);
    const data = await adminReportsService.getCategoryPerformance(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Service category performance reports retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getWorkerReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = workerReportQuerySchema.parse(req.query);
    const data = await adminReportsService.getWorkerPerformance(validatedQuery);
    res.status(200).json({
      success: true,
      message: 'Worker performance reports retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportReportCsvHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const type = (req.params.type || req.query.type) as ReportExportType;
    const validatedQuery = reportExportQuerySchema.parse({
      ...req.query,
      type,
    });

    const { filename, csv } = await adminReportsService.exportReportCsv(
      validatedQuery.type,
      validatedQuery
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}
