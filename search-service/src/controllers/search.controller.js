const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const searchService = require("../services/search.service");


exports.searchTrains = asyncHandler(async(req, res) => {
    const {from, to, date} = req.query;

    if(!from || !to) {
        throw new BadRequestError('from and to station names/codes are required');
    }

    const result = await searchService.searchTrains(from, to, date || null);
    return res.status(200).json({
        success: true,
        data: result
    })
})

exports.autocomplete = asyncHandler(async(req, res) => {
    const {q} = req.query;

    if(!q) {
        throw new BadRequestError('Provide at least 2 characters');
    }

    const suggestions = await searchService.autocomplete(q);

    return res.status(200).json({
        success: true,
        data: suggestions
    })
})