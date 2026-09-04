// apps/backend/src/controllers/campaignController.ts
import { Request, Response } from 'express';
import { CampaignService } from '../services/campaignService.js';
import { parseLeadsText } from '../utils/csvParser.js';

export class CampaignController {
  /**
   * POST /api/campaigns
   */
  static async createCampaign(req: Request, res: Response) {
    const userId = req.user!.id;
    const result = await CampaignService.createCampaign(userId, req.body);
    res.status(201).json({
      success: true,
      data: result,
    });
  }

  /**
   * GET /api/campaigns
   */
  static async getCampaigns(req: Request, res: Response) {
    const userId = req.user!.id;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    const result = await CampaignService.getCampaigns(userId, page, limit);
    res.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  }

  /**
   * GET /api/campaigns/:id
   */
  static async getCampaignById(req: Request, res: Response) {
    const userId = req.user!.id;
    const id = req.params.id;

    const campaign = await CampaignService.getCampaignById(userId, id);
    res.json({
      success: true,
      data: campaign,
    });
  }

  /**
   * POST /api/campaigns/parse-leads
   * Parses uploaded CSV text and returns stats and valid recipients
   */
  static async parseLeads(req: Request, res: Response) {
    const { content } = req.body;
    if (typeof content !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'CSV text content is required' },
      });
    }

    const parseResult = parseLeadsText(content);
    res.json({
      success: true,
      data: parseResult,
    });
  }
}
